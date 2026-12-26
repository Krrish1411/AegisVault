import type {
  VaultService,
  CreateVaultInput,
  UnlockVaultInput,
  RecoverVaultInput,
} from './VaultService';
import {
  flushPendingAutoBackup,
  getLastAutoBackupMeta,
  getLocalBackupDateStamp,
  stageEncryptedAutoBackup,
  type AutoBackupFlushResult,
} from '@/application/services/autoBackupQueue';
import type {
  DecryptedVaultDomain,
  VaultItemEnvelope,
  VaultSettings,
  VaultFolder,
  AuditEvent,
  AttachmentMetadata,
  VaultRecord,
  EmergencyContact,
} from '@/domain/vault/types';
import {
  buildClearPasswordHistoryItem,
  buildDeletePasswordHistoryItem,
  buildDemoVaultDomain,
  buildRestorePasswordHistoryItem,
} from './vault/vaultDemoAndHistoryOps';
import type { VaultRepository } from '@/storage/ports/VaultRepository';
import { SqliteVaultRepository, type CapturedCredentialRecord } from '@/storage/sqlite/SqliteVaultRepository';
import { createDefaultVaultRepository } from '@/storage/createVaultRepository';
import {
  createEncryptedVault,
  unlockEncryptedVault,
  unlockEncryptedVaultWithRecovery,
  rewrapVaultKeyWithNewPassword,
  wrapVaultKeyWithRecovery,
  reencryptVaultPayload,
  decryptVaultPayloadWithKey,
} from '@/security/crypto/vaultCrypto';
import {
  buildDeleteItemDomain,
  buildImportedDomain,
  buildInitialVaultDomain,
  buildMoveToTrashDomain,
  buildRestoreFromTrashDomain,
  buildSaveItemDomain,
  buildSaveItemsBulkDomain,
  collectPortableAttachments,
  restoreBundledOrPortableAttachments,
  rotateMasterPasswordAndAttachments,
  saveRestoredFreshAttachments,
} from './vault/vaultBackupAndItemOps';
import { SodiumCryptoProvider } from '@/security/crypto/SodiumCryptoProvider';
import { generateRecoveryPhrase } from '@/security/crypto/bip39';
import {
  setupQuickPin,
  hasQuickPin,
  unwrapWithQuickPin,
  clearQuickPin,
  getQuickPinRemainingAttempts,
} from '@/security/crypto/deviceAuth';
import {
  setupBiometricUnlock,
  unlockWithBiometric,
  hasBiometricUnlock,
  clearBiometricUnlock,
  isBiometricSupportedOnDevice,
} from '@/security/crypto/biometricAuth';
import {
  exportEncryptedVault,
  importEncryptedVault,
} from '@/security/export/vaultExport';
import { inMemorySearchIndex } from '@/domain/organization/searchIndex';
import { expiredTrashIds } from '@/domain/organization/trash';
import {
  buildCreateFolderDomain,
  buildDeleteFolderDomain,
  buildUpdateFolderDomain,
} from './vault/vaultFolderOps';
import {
  addAttachmentToDomain,
  buildDeleteAttachmentDomain,
  buildLinkAttachmentToItemDomain,
  buildToggleFavoriteAttachmentDomain,
  readDecryptedAttachment,
} from './vault/vaultAttachmentOps';
import {
  buildAddEmergencyContactDomain,
  buildClearAllItemsDomain,
  buildCreateVaultRecordDomain,
  buildDeleteEmergencyContactDomain,
  buildDeleteVaultRecordDomain,
  buildLinkItemsDomain,
  buildRenamePrimaryDomain,
  buildRenameVaultRecordDomain,
  buildReorderItemsDomain,
  buildUnlinkItemsDomain,
  buildUpdateEmergencyContactStatusDomain,
  getVaultRecordsFromDomain,
} from './vault/vaultLinkAndRecordOps';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import {
  VaultNotFoundError,
  VaultLockedError,
  AuthenticationFailedError,
  VaultItemNotFoundError,
  ValidationError,
} from '@/lib/errors/VaultError';
import { useSessionStore } from '@/state/sessionStore';
import { useUiStore } from '@/state/uiStore';
import { logger } from '@/lib/logger';
import { revokeAllTrackedBlobUrls } from '@/lib/security/blobUrlRegistry';

export class AppVaultService implements VaultService {
  private repository: VaultRepository;
  private cryptoProvider: SodiumCryptoProvider;
  private inMemoryDomain: DecryptedVaultDomain | null = null;
  private inMemoryVaultKey: Uint8Array | null = null;
  private listeners = new Set<() => void>();
  private syncChannel: BroadcastChannel | null = null;
  private demoMode = false;
  private persistQueue: Promise<void> = Promise.resolve();
  private isLocking = false;

  private enqueuePersist<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.persistQueue.then(fn, fn);
    this.persistQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  constructor(
    repository: VaultRepository = createDefaultVaultRepository(),
    cryptoProvider: SodiumCryptoProvider = new SodiumCryptoProvider()
  ) {
    this.repository = repository;
    this.cryptoProvider = cryptoProvider;
    if (typeof BroadcastChannel !== 'undefined') {
      this.syncChannel = new BroadcastChannel('aegisvault_session_sync');
      this.syncChannel.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === 'LOCK_ALL' && useSessionStore.getState().status === 'unlocked') {
          void this.lockVault(false);
        }
      };
    }
  }

  private async commitDirect(
    nextDomain: DecryptedVaultDomain,
    vaultKey: Uint8Array,
    currentContainer: NonNullable<Awaited<ReturnType<VaultRepository['read']>>>
  ): Promise<void> {
    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
  }

  private async ensureContainer() {
    const ctx = this.ensureUnlocked();
    const container = await this.repository.read();
    if (!container) throw new VaultNotFoundError();
    return { ...ctx, container };
  }

  private async syncNativeAutofillIndex(domain: DecryptedVaultDomain): Promise<void> {
    if ('syncAutofillIndex' in this.repository && typeof (this.repository as SqliteVaultRepository).syncAutofillIndex === 'function') {
      await (this.repository as SqliteVaultRepository).syncAutofillIndex(domain);
    }
  }

  private async activateUnlockedSession(
    domain: DecryptedVaultDomain,
    vaultKey: Uint8Array,
    options: { syncAutofill?: boolean } = {}
  ): Promise<void> {
    this.inMemoryDomain = domain;
    this.inMemoryVaultKey = vaultKey;
    inMemorySearchIndex.buildIndex(domain);

    const session = useSessionStore.getState();
    session.syncFromVaultSettings(domain.settings);
    session.unlock(domain.metadata.name);
    this.notify();

    if (options.syncAutofill !== false) {
      await this.syncNativeAutofillIndex(domain);
    }
    void this.purgeExpiredTrash().catch((err) => {
      logger.warn('Could not empty old items from the bin', { component: 'AppVaultService', error: err });
    });
  }

  async getCapturedCredentials(): Promise<CapturedCredentialRecord[]> {
    if ('getCapturedCredentials' in this.repository && typeof (this.repository as SqliteVaultRepository).getCapturedCredentials === 'function') {
      return await (this.repository as SqliteVaultRepository).getCapturedCredentials();
    }
    return [];
  }

  async dismissCapturedCredential(id: string): Promise<void> {
    if ('dismissCapturedCredential' in this.repository && typeof (this.repository as SqliteVaultRepository).dismissCapturedCredential === 'function') {
      await (this.repository as SqliteVaultRepository).dismissCapturedCredential(id);
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        logger.error('Error in vault listener', { error: e instanceof Error ? e.message : String(e) });
      }
    });
    try {
      useUiStore.getState().bumpVaultRevision();
    } catch {
      // safe fallback
    }
  }

  async isVaultCreated(): Promise<boolean> {
    return await this.repository.exists();
  }

  async createVault(input: CreateVaultInput): Promise<{ recoveryPhrase: string }> {
    const { initialDomain, vaultId, recoveryPhrase } = buildInitialVaultDomain(
      input.vaultName,
      input.settings,
      input.recoveryPhrase
    );
    const { container, vaultKey } = await createEncryptedVault(
      input.masterPassword,
      initialDomain,
      recoveryPhrase
    );
    await this.repository.create(container);
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    await this.activateUnlockedSession(initialDomain, vaultKey, { syncAutofill: false });
    logger.info('Vault created and initialized successfully with BIP39 recovery wrap', {
      component: 'AppVaultService',
      vaultId,
    });
    return { recoveryPhrase };
  }

  async unlockVault(input: UnlockVaultInput): Promise<void> {
    const container = await this.repository.read();
    if (!container) {
      throw new VaultNotFoundError('No vault found on this device');
    }

    const { domain, vaultKey } = await unlockEncryptedVault(input.masterPassword, container);
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    const { lastAt } = getLastAutoBackupMeta();
    if (!lastAt || !lastAt.startsWith(getLocalBackupDateStamp())) {
      void flushPendingAutoBackup('background');
    }
    await this.activateUnlockedSession(domain, vaultKey);
    logger.info('Vault unlocked successfully', { component: 'AppVaultService', vaultId: domain.metadata.id });
  }

  async unlockWithQuickPin(pin: string): Promise<void> {
    const container = await this.repository.read();
    if (!container) {
      throw new VaultNotFoundError('No vault found on this device');
    }

    const vaultKey = await unwrapWithQuickPin(pin);
    let domain: DecryptedVaultDomain;
    try {
      domain = await decryptVaultPayloadWithKey(container, vaultKey, this.cryptoProvider);
    } catch (err) {
      this.cryptoProvider.memzero(vaultKey);
      throw err;
    }

    await this.activateUnlockedSession(domain, vaultKey);
    logger.info('Vault unlocked via Quick PIN', { component: 'AppVaultService', vaultId: domain.metadata.id });
  }

  async setupQuickPin(pin: string): Promise<void> {
    const { vaultKey } = this.ensureUnlocked();
    await setupQuickPin(pin, vaultKey);
    logger.info('Quick PIN configured for instant device unlock', { component: 'AppVaultService' });
  }

  hasQuickPin(): boolean {
    return hasQuickPin();
  }

  clearQuickPin(): void {
    clearQuickPin();
    logger.info('Quick PIN cleared from device', { component: 'AppVaultService' });
  }

  getQuickPinRemainingAttempts(): number {
    return getQuickPinRemainingAttempts();
  }

  async unlockWithBiometric(): Promise<void> {
    const container = await this.repository.read();
    if (!container) {
      throw new VaultNotFoundError('No vault found on this device');
    }

    const vaultKey = await unlockWithBiometric();
    let domain: DecryptedVaultDomain;
    try {
      domain = await decryptVaultPayloadWithKey(container, vaultKey, this.cryptoProvider);
    } catch (err) {
      this.cryptoProvider.memzero(vaultKey);
      throw err;
    }

    await this.activateUnlockedSession(domain, vaultKey);
    stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    const { lastAt } = getLastAutoBackupMeta();
    if (!lastAt || !lastAt.startsWith(getLocalBackupDateStamp())) {
      void flushPendingAutoBackup('background');
    }
    logger.info('Vault unlocked via Pure Biometrics', { component: 'AppVaultService', vaultId: domain.metadata.id });
  }

  async setupBiometricUnlock(): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    await setupBiometricUnlock(vaultKey);
    await this.syncNativeAutofillIndex(domain);
    logger.info('Pure Biometric Unlock configured for hardware-backed access', { component: 'AppVaultService' });
  }

  hasBiometricUnlock(): boolean {
    return hasBiometricUnlock();
  }

  clearBiometricUnlock(): void {
    clearBiometricUnlock();
    logger.info('Biometric unlock disabled and cleared from device', { component: 'AppVaultService' });
  }

  async isBiometricSupported(): Promise<boolean> {
    return await isBiometricSupportedOnDevice();
  }

  /**
   * Verifies the Master Password against the stored encrypted vault without altering session state.
   */
  async verifyMasterPassword(masterPassword: string): Promise<boolean> {
    if (!masterPassword) return false;
    const container = await this.repository.read();
    if (!container) return false;
    let vaultKey: Uint8Array | null = null;
    try {
      const result = await unlockEncryptedVault(masterPassword, container);
      vaultKey = result.vaultKey;
      return true;
    } catch {
      return false;
    } finally {
      if (vaultKey) {
        this.cryptoProvider.memzero(vaultKey);
      }
    }
  }

  isDemoMode(): boolean {
    return this.demoMode;
  }

  async enterDemoVault(): Promise<void> {
    await this.cryptoProvider.init();
    const demoDomain = buildDemoVaultDomain();
    if (this.inMemoryVaultKey) {
      this.cryptoProvider.memzero(this.inMemoryVaultKey);
    }
    this.demoMode = true;
    this.inMemoryVaultKey = this.cryptoProvider.randomBytes(32);
    this.inMemoryDomain = demoDomain;
    inMemorySearchIndex.buildIndex(demoDomain);
    useSessionStore.getState().enterDemo(demoDomain.metadata.name);
    useUiStore.getState().incrementVaultRevision();
    this.notify();
  }

  async lockVault(broadcast = true): Promise<void> {
    this.isLocking = true;
    try {
      await this.persistQueue;
    } catch {
      // Wait for any in-flight write to complete before wiping key material
    }

    try {
      if (!this.demoMode && this.inMemoryDomain) {
        try {
          await flushPendingAutoBackup('lock');
        } catch (err) {
          logger.warn('Auto-backup on lock failed (non-fatal)', { component: 'AppVaultService', error: err });
        }
      }

      this.demoMode = false;
      // Purge key material and decrypted domain from memory
      if (this.inMemoryVaultKey) {
        this.cryptoProvider.memzero(this.inMemoryVaultKey);
        this.inMemoryVaultKey = null;
      }
    } finally {
      this.isLocking = false;
    }
    this.inMemoryDomain = null;
    inMemorySearchIndex.clear();
    revokeAllTrackedBlobUrls();
    void import('@/domain/security-center/workerScanClient').then((m) => m.clearCachedSecurityReport());

    useSessionStore.getState().lock();

    if (broadcast && this.syncChannel) {
      try {
        this.syncChannel.postMessage({ type: 'LOCK_ALL' });
      } catch {
        // ignore closed channel errors
      }
    }
    this.notify();
    logger.info('Vault locked, decrypted memory cleared', { component: 'AppVaultService' });

    // Non-blocking best-effort clipboard wipe (never blocks instant UI lock)
    void webClipboard.clear().catch(() => {});
  }

  async recoverVault(input: RecoverVaultInput): Promise<void> {
    const container = await this.repository.read();
    if (!container) {
      throw new VaultNotFoundError('No vault container found on this device');
    }

    // 1. Decrypt using BIP39 recovery phrase
    const { domain, vaultKey } = await unlockEncryptedVaultWithRecovery(
      input.recoveryPhrase,
      container
    );

    // 2. Re-wrap Vault Key with the new master password
    const rewrappedContainer = await rewrapVaultKeyWithNewPassword(
      vaultKey,
      input.newMasterPassword,
      container
    );

    // 3. Atomically persist updated container
    await this.repository.replaceAtomically(rewrappedContainer);

    await this.activateUnlockedSession(domain, vaultKey);
    logger.info('Vault recovered successfully with BIP39 recovery phrase and re-wrapped with new master password', {
      component: 'AppVaultService',
      vaultId: domain.metadata.id,
    });
  }

  async changeMasterPassword(newMasterPassword: string, currentMasterPassword?: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    if (currentMasterPassword !== undefined) {
      const verified = await unlockEncryptedVault(currentMasterPassword, currentContainer);
      this.cryptoProvider.memzero(verified.vaultKey);
    }

    const now = new Date().toISOString();
    const auditEvent: AuditEvent = {
      id: `audit-${Date.now()}-pw-change`,
      action: 'master_password_changed',
      timestamp: now,
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      auditEvents: [auditEvent, ...domain.auditEvents],
    };

    // Re-encrypt payload with audit event, then re-wrap key
    const containerWithPayload = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    const nextContainer = await rewrapVaultKeyWithNewPassword(
      vaultKey,
      newMasterPassword,
      containerWithPayload
    );

    await this.repository.replaceAtomically(nextContainer);
    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);
    this.notify();

    logger.info('Master password changed successfully (Vault Key re-wrapped)', {
      component: 'AppVaultService',
      vaultId: domain.metadata.id,
    });
  }

  /**
   * Changes the master password and also makes a new vault key, new recovery words and new
   * attachment copies, so an old backup plus the old password can't open newer copies.
   * Crash-safe: nothing the old vault needs is touched before the new container is written.
   */
  async changeMasterPasswordAndVaultKey(
    newMasterPassword: string,
    currentMasterPassword: string
  ): Promise<{ recoveryPhrase: string }> {
    return this.enqueuePersist(async () => {
      const { domain, vaultKey: oldKey } = this.ensureUnlocked();
      if (this.demoMode) throw new ValidationError('The demo vault has no master password.');
      const currentContainer = await this.repository.read();
      if (!currentContainer) throw new VaultNotFoundError();
      const verified = await unlockEncryptedVault(currentMasterPassword, currentContainer);
      this.cryptoProvider.memzero(verified.vaultKey);
      const { container, newKey, nextDomain, recoveryPhrase, oldAttachmentIds } =
        await rotateMasterPasswordAndAttachments(
          domain,
          oldKey,
          newMasterPassword,
          this.repository,
          this.cryptoProvider
        );
      this.cryptoProvider.memzero(oldKey);
      this.inMemoryVaultKey = newKey;
      this.inMemoryDomain = nextDomain;
      inMemorySearchIndex.buildIndex(nextDomain);
      for (const oldId of oldAttachmentIds) {
        await this.repository.deleteAttachment?.(oldId).catch(() => undefined);
      }
      if (hasBiometricUnlock()) clearBiometricUnlock();
      stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
      useUiStore.getState().incrementVaultRevision();
      this.notify();
      logger.info('Master password and vault key changed', { component: 'AppVaultService' });
      return { recoveryPhrase };
    });
  }

  /** Replaces the 24 recovery words. The old words stop working on this copy of the vault. */
  async createNewRecoveryPhrase(): Promise<string> {
    return this.enqueuePersist(async () => {
      const { vaultKey } = this.ensureUnlocked();
      if (this.demoMode) {
        throw new ValidationError('The demo vault has no recovery words.');
      }
      const currentContainer = await this.repository.read();
      if (!currentContainer) {
        throw new VaultNotFoundError();
      }
      const keyCopy = new Uint8Array(vaultKey);
      try {
        const recoveryPhrase = generateRecoveryPhrase();
        const recoveryWrap = await wrapVaultKeyWithRecovery(keyCopy, recoveryPhrase, this.cryptoProvider);
        const nextContainer = { ...currentContainer, recoveryWrap };
        await this.repository.replaceAtomically(nextContainer);
        stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
        return recoveryPhrase;
      } finally {
        this.cryptoProvider.memzero(keyCopy);
      }
    });
  }

  async exportVault(backupPassword: string): Promise<string> {
    const { domain } = this.ensureUnlocked();
    const portableAttachments = await collectPortableAttachments(domain, this.repository, (id) =>
      this.getDecryptedAttachment(id)
    );
    return exportEncryptedVault(domain, backupPassword, undefined, undefined, portableAttachments);
  }

  async restoreVaultFromBackup(
    backupJson: string,
    backupPassword: string,
    newMasterPassword?: string
  ): Promise<{ recoveryPhrase: string }> {
    const importedDomain = await importEncryptedVault(backupJson, backupPassword);
    const { bundledAttachments: _ignoredBundled, restoredAttachmentBlobs, ...cleanDomain } = importedDomain;
    const effectiveMasterPassword = (newMasterPassword && newMasterPassword.trim()) || backupPassword;
    const { container, vaultKey, recoveryPhrase } = await createEncryptedVault(effectiveMasterPassword, cleanDomain);
    if (await this.repository.exists()) {
      await this.repository.replaceAtomically(container);
    } else {
      await this.repository.create(container);
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
      stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    }
    await saveRestoredFreshAttachments(restoredAttachmentBlobs, vaultKey, this.repository, this.cryptoProvider);
    await this.activateUnlockedSession(cleanDomain, vaultKey);
    logger.info('Vault restored on fresh device from .aegisvault backup', {
      component: 'AppVaultService',
      itemCount: cleanDomain.items.length,
    });
    return { recoveryPhrase };
  }

  async importVault(
    backupJson: string,
    backupPassword: string,
    mode: 'replace' | 'merge' = 'replace'
  ): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) throw new VaultNotFoundError();
    const importedDomain = await importEncryptedVault(backupJson, backupPassword);
    await restoreBundledOrPortableAttachments(importedDomain, vaultKey, this.repository, this.cryptoProvider);
    const {
      bundledAttachments: _ignoredBundled,
      restoredAttachmentBlobs: _ignoredBlobs,
      ...cleanImportedDomain
    } = importedDomain;
    const nextDomain = buildImportedDomain(domain, cleanImportedDomain, mode);
    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);
    useSessionStore.getState().syncFromVaultSettings(nextDomain.settings);
    this.notify();
    await this.syncNativeAutofillIndex(nextDomain);
    logger.info(`Vault backup imported successfully (${mode} mode)`, {
      component: 'AppVaultService',
      itemCount: nextDomain.items.length,
    });
  }

  getDecryptedVault(): DecryptedVaultDomain | null {
    return this.inMemoryDomain;
  }

  private ensureUnlocked(): { domain: DecryptedVaultDomain; vaultKey: Uint8Array } {
    if (!this.inMemoryDomain || !this.inMemoryVaultKey) {
      throw new AuthenticationFailedError('Vault is locked. Please unlock before mutating data.');
    }
    return {
      domain: this.inMemoryDomain,
      vaultKey: this.inMemoryVaultKey,
    };
  }

  private async persistDomain(nextDomain: DecryptedVaultDomain): Promise<void> {
    return this.enqueuePersist(async () => {
      if (this.isLocking) {
        throw new VaultLockedError('Vault is locking; write aborted safely.');
      }
      const { vaultKey } = this.ensureUnlocked();
      const keyCopy = new Uint8Array(vaultKey);
      if (keyCopy.length !== 32 || keyCopy.every((b) => b === 0)) {
        this.cryptoProvider.memzero(keyCopy);
        throw new VaultLockedError('Vault session key is unavailable; write aborted safely.');
      }
      try {
        if (!this.demoMode) {
          const currentContainer = await this.repository.read();
          if (!currentContainer) {
            throw new VaultNotFoundError();
          }
          const nextContainer = await reencryptVaultPayload(nextDomain, keyCopy, currentContainer);
          await this.repository.replaceAtomically(nextContainer);
          stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
          this.scheduleAutoBackupFlush();
        }
        this.inMemoryDomain = nextDomain;
        inMemorySearchIndex.buildIndex(nextDomain);
        useUiStore.getState().incrementVaultRevision();
        this.notify();
        if (!this.demoMode) {
          void this.syncNativeAutofillIndex(nextDomain);
        }
      } finally {
        this.cryptoProvider.memzero(keyCopy);
      }
    });
  }

  async resyncNativeAutofill(): Promise<number> {
    if (this.demoMode || !this.inMemoryDomain) return 0;
    await this.syncNativeAutofillIndex(this.inMemoryDomain);
    return this.inMemoryDomain.items.length;
  }

  private autoBackupTimer: ReturnType<typeof setTimeout> | null = null;

  private scheduleAutoBackupFlush(): void {
    if (this.autoBackupTimer) {
      clearTimeout(this.autoBackupTimer);
    }
    this.autoBackupTimer = setTimeout(() => {
      this.autoBackupTimer = null;
      void flushPendingAutoBackup('background');
    }, 2500);
  }

  async triggerAutoBackupNow(): Promise<AutoBackupFlushResult> {
    if (this.demoMode) {
      return { ok: false, skipped: true, error: 'Auto-backup is disabled in Demo Mode.' };
    }
    const container = await this.repository.read();
    if (!container) {
      return { ok: false, error: 'No vault container found on this device.' };
    }
    stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    return flushPendingAutoBackup('manual');
  }

  async saveItem(item: VaultItemEnvelope): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildSaveItemDomain(domain, item));
    logger.info(`Vault item saved (${item.type})`, { component: 'AppVaultService', itemId: item.id });
  }

  async saveItemsBulk(
    items: readonly VaultItemEnvelope[],
    newFolders: readonly VaultFolder[] = []
  ): Promise<number> {
    if (items.length === 0) return 0;
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildSaveItemsBulkDomain(domain, items, newFolders));
    logger.info(`Bulk saved ${items.length} vault items in 1 atomic write`, {
      component: 'AppVaultService',
      count: items.length,
    });
    return items.length;
  }

  /** What the Delete buttons do: the item waits in the bin for 30 days. */
  async moveItemToTrash(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildMoveToTrashDomain(domain, itemId));
  }

  async restoreItemFromTrash(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildRestoreFromTrashDomain(domain, itemId));
  }

  private async purgeExpiredTrash(): Promise<void> {
    for (const id of expiredTrashIds(this.inMemoryDomain?.items ?? [])) {
      if (!this.inMemoryDomain) return;
      await this.deleteItem(id);
    }
  }

  /** Deletes for good, attachments included. Only the bin calls this. */
  async deleteItem(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const nextDomain = await buildDeleteItemDomain(domain, this.repository, itemId);
    await this.persistDomain(nextDomain);
    await this.syncNativeAutofillIndex(nextDomain);
    logger.info('Vault item deleted', { component: 'AppVaultService', itemId });
  }

  async toggleFavoriteItem(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const item = domain.items.find((i) => i.id === itemId);
    if (!item) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }

    await this.saveItem({
      ...item,
      favorite: !item.favorite,
    });
  }

  async toggleArchiveItem(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const item = domain.items.find((i) => i.id === itemId);
    if (!item) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }

    await this.saveItem({
      ...item,
      archived: !item.archived,
    });
  }

  // --- Folder Management ---

  async createFolder(name: string, parentId?: string): Promise<VaultFolder> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, newFolder } = buildCreateFolderDomain(domain, name, parentId);
    await this.commitDirect(nextDomain, vaultKey, container);
    inMemorySearchIndex.buildIndex(nextDomain);
    return newFolder;
  }

  async updateFolder(folderId: string, updates: Partial<VaultFolder>): Promise<VaultFolder> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, updatedFolder } = buildUpdateFolderDomain(domain, folderId, updates);
    await this.commitDirect(nextDomain, vaultKey, container);
    inMemorySearchIndex.buildIndex(nextDomain);
    return updatedFolder;
  }

  async deleteFolder(
    folderId: string,
    deleteItemsOption: 'move_to_root' | 'delete_all' = 'move_to_root'
  ): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const nextDomain = buildDeleteFolderDomain(domain, folderId, deleteItemsOption);
    await this.commitDirect(nextDomain, vaultKey, container);
    inMemorySearchIndex.buildIndex(nextDomain);
  }

  // --- Password History Operations ---

  async restorePasswordFromHistory(itemId: string, historyEntryId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.saveItem(buildRestorePasswordHistoryItem(domain, itemId, historyEntryId));
  }

  async deletePasswordHistoryEntry(itemId: string, historyEntryId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.saveItem(buildDeletePasswordHistoryItem(domain, itemId, historyEntryId));
  }

  async clearPasswordHistory(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.saveItem(buildClearPasswordHistoryItem(domain, itemId));
  }

  async updateSettings(settings: Partial<VaultSettings>): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();
    const nextSettings: VaultSettings = {
      ...domain.settings,
      ...settings,
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      settings: nextSettings,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    useSessionStore.getState().syncFromVaultSettings(nextSettings);
    logger.info('Vault settings updated', { component: 'AppVaultService' });
  }

  async addAttachment(
    file: { filename: string; mediaType: string; data: Uint8Array },
    itemId?: string
  ): Promise<AttachmentMetadata> {
    await this.cryptoProvider.init();
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, metadata } = await addAttachmentToDomain(
      domain,
      vaultKey,
      this.repository,
      this.cryptoProvider,
      file,
      itemId
    );
    await this.commitDirect(nextDomain, vaultKey, container);
    logger.info(`Attachment added: ${file.filename} (${file.data.byteLength} bytes)`, { component: 'AppVaultService' });
    return metadata;
  }

  async getDecryptedAttachment(
    attachmentId: string
  ): Promise<{ data: Uint8Array; metadata: AttachmentMetadata }> {
    await this.cryptoProvider.init();
    const { domain, vaultKey } = this.ensureUnlocked();
    return readDecryptedAttachment(domain, vaultKey, this.repository, this.cryptoProvider, attachmentId);
  }

  async deleteAttachment(attachmentId: string): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const nextDomain = await buildDeleteAttachmentDomain(domain, this.repository, attachmentId);
    await this.commitDirect(nextDomain, vaultKey, container);
    logger.info(`Attachment deleted: ${attachmentId}`, { component: 'AppVaultService' });
  }

  async getAttachmentTotalBytes(): Promise<number> {
    const domain = this.inMemoryDomain;
    if (!domain) return 0;
    return domain.attachments.reduce((sum, a) => sum + a.sizeBytes, 0);
  }

  async toggleFavoriteAttachment(attachmentId: string): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildToggleFavoriteAttachmentDomain(domain, attachmentId), vaultKey, container);
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Toggled favorite on attachment ${attachmentId}`, { component: 'AppVaultService' });
  }

  async linkAttachmentToItem(attachmentId: string, itemId: string | null): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildLinkAttachmentToItemDomain(domain, attachmentId, itemId), vaultKey, container);
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Attachment ${attachmentId} link updated to item ${itemId}`, { component: 'AppVaultService' });
  }

  async linkItemToItem(sourceItemId: string, targetItemId: string): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildLinkItemsDomain(domain, sourceItemId, targetItemId), vaultKey, container);
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Linked items ${sourceItemId} <-> ${targetItemId}`, { component: 'AppVaultService' });
  }

  async unlinkItemFromItem(sourceItemId: string, targetItemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const nextDomain = buildUnlinkItemsDomain(domain, sourceItemId, targetItemId);
    await this.persistDomain(nextDomain);
    useUiStore.getState().bumpVaultRevision();
    logger.info(`Unlinked items ${sourceItemId} <-> ${targetItemId}`, { component: 'AppVaultService' });
  }

  async renamePrimaryVault(newName: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const { nextDomain, trimmed } = buildRenamePrimaryDomain(domain, newName);
    await this.persistDomain(nextDomain);
    useSessionStore.getState().setVaultName(trimmed);
  }

  async renameVaultRecord(vaultId: string, newName: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildRenameVaultRecordDomain(domain, vaultId, newName));
  }

  async reorderItems(orderedIds: readonly string[]): Promise<void> {
    const { domain } = this.ensureUnlocked();
    await this.persistDomain(buildReorderItemsDomain(domain, orderedIds));
    logger.info(`Reordered ${orderedIds.length} vault items`, { component: 'AppVaultService' });
  }

  getVaultRecords(): VaultRecord[] {
    return getVaultRecordsFromDomain(this.inMemoryDomain);
  }

  async createVaultRecord(input: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
  }): Promise<VaultRecord> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, newVault } = buildCreateVaultRecordDomain(domain, input);
    await this.commitDirect(nextDomain, vaultKey, container);
    this.notify();
    return newVault;
  }

  async deleteVaultRecord(vaultId: string): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildDeleteVaultRecordDomain(domain, vaultId), vaultKey, container);
    this.notify();
  }

  async clearAllItems(vaultId?: string): Promise<{ deletedCount: number }> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, deletedCount } = await buildClearAllItemsDomain(domain, this.repository, vaultId);
    await this.commitDirect(nextDomain, vaultKey, container);
    inMemorySearchIndex.buildIndex(nextDomain);
    this.notify();
    await this.syncNativeAutofillIndex(nextDomain);
    logger.warn('Cleared vault items', { component: 'AppVaultService', deletedCount, ...(vaultId ? { vaultId } : {}) });
    return { deletedCount };
  }

  async purgeEntireVault(): Promise<void> {
    await this.persistQueue.catch(() => {});
    if (this.inMemoryVaultKey) {
      this.cryptoProvider.memzero(this.inMemoryVaultKey);
      this.inMemoryVaultKey = null;
    }
    this.inMemoryDomain = null;
    inMemorySearchIndex.clear();
    clearQuickPin();
    clearBiometricUnlock();
    try {
      await webClipboard.clear();
    } catch {
      // Best-effort clipboard wipe
    }
    await this.repository.delete();
    useSessionStore.getState().reset();
    this.notify();
    logger.warn('Entire vault and attachments permanently purged from storage', { component: 'AppVaultService' });
  }

  // --- Emergency Access & Digital Legacy ---

  getEmergencyContacts(): readonly EmergencyContact[] {
    return this.inMemoryDomain?.emergencyContacts ?? [];
  }

  async addEmergencyContact(
    input: {
      name: string;
      email: string;
      relationship?: string | undefined;
      accessLevel: 'full' | 'selected';
      waitPeriodDays: number;
    },
    emergencyPin: string
  ): Promise<{ contact: EmergencyContact; grantJson: string }> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    const { nextDomain, contact, grantJson } = await buildAddEmergencyContactDomain(
      domain,
      this.cryptoProvider,
      input,
      emergencyPin
    );
    await this.commitDirect(nextDomain, vaultKey, container);
    this.notify();
    logger.info(`Emergency contact added: ${contact.name} (${contact.email})`, { component: 'AppVaultService', contactId: contact.id });
    return { contact, grantJson };
  }

  async deleteEmergencyContact(contactId: string): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildDeleteEmergencyContactDomain(domain, contactId), vaultKey, container);
    this.notify();
    logger.info(`Emergency contact deleted: ${contactId}`, { component: 'AppVaultService' });
  }

  async updateEmergencyContactStatus(
    contactId: string,
    status: EmergencyContact['status'],
    requestDate?: string | undefined
  ): Promise<void> {
    const { domain, vaultKey, container } = await this.ensureContainer();
    await this.commitDirect(buildUpdateEmergencyContactStatusDomain(domain, contactId, status, requestDate), vaultKey, container);
    this.notify();
    logger.info(`Emergency contact status updated: ${contactId} -> ${status}`, { component: 'AppVaultService' });
  }

  async approveEmergencyRequest(contactId: string): Promise<void> {
    await this.updateEmergencyContactStatus(contactId, 'approved');
  }

  async rejectEmergencyRequest(contactId: string): Promise<void> {
    await this.updateEmergencyContactStatus(contactId, 'revoked');
  }

  async resetEmergencyRequest(contactId: string): Promise<void> {
    await this.updateEmergencyContactStatus(contactId, 'active', undefined);
  }
}

export const appVaultService = new AppVaultService();
