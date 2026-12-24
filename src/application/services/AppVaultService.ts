import type {
  VaultService,
  CreateVaultInput,
  UnlockVaultInput,
  RecoverVaultInput,
} from './VaultService';
import { generateSecureId } from '@/lib/security/ids';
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
  LoginPayload,
  AttachmentMetadata,
  VaultRecord,
  EmergencyContact,
} from '@/domain/vault/types';
import { createEmergencyGrantPackage } from '@/domain/emergency/emergencyAccessEngine';
import { DEFAULT_VAULT_SETTINGS } from '@/domain/vault/types';
import { DEMO_FOLDERS, generateDemoVaultItems } from '@/domain/demo/demoVaultData';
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
import { remapAttachmentIds } from '@/security/crypto/vaultKeyRotation';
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
  type PortableAttachmentInput,
} from '@/security/export/vaultExport';
import { FORMAT_VERSION, CRYPTO_PROFILE } from '@/security/serialization/vaultSerializer';
import { inMemorySearchIndex } from '@/domain/organization/searchIndex';
import { expiredTrashIds, fromTrash, isInTrash, toTrash } from '@/domain/organization/trash';
import { validateFolderMove, getDescendantFolderIds } from '@/domain/organization/folderTree';
import {
  encryptAttachmentBlob,
  decryptAttachmentBlob,
  validateAttachmentSize,
} from '@/domain/attachments/attachmentEngine';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import {
  VaultNotFoundError,
  VaultLockedError,
  AuthenticationFailedError,
  VaultItemNotFoundError,
  VaultCorruptedError,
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
    const vaultId = generateSecureId('vault');
    const now = new Date().toISOString();
    const recoveryPhrase = input.recoveryPhrase ? input.recoveryPhrase.trim() : generateRecoveryPhrase();

    const initialSettings: VaultSettings = {
      ...DEFAULT_VAULT_SETTINGS,
      ...input.settings,
    };

    const initialAudit: AuditEvent = {
      id: `audit-${Date.now()}-init`,
      action: 'vault_created',
      timestamp: now,
      details: {
        vaultName: input.vaultName,
      },
    };

    const initialDomain: DecryptedVaultDomain = {
      metadata: {
        id: vaultId,
        name: input.vaultName,
        createdAt: now,
        updatedAt: now,
        formatVersion: FORMAT_VERSION,
        cryptoProfile: CRYPTO_PROFILE,
      },
      settings: initialSettings,
      vaults: [
        {
          id: 'vault-personal',
          name: 'Personal Vault',
          description: 'Primary private vault for logins, identity, and personal records',
          color: '#12855a',
          isDefault: true,
          createdAt: now,
        },
        {
          id: 'vault-work',
          name: 'Work & Tech',
          description: 'Developer keys, cloud infrastructure, and enterprise credentials',
          color: '#5865f2',
          createdAt: now,
        },
      ],
      items: [],
      folders: [],
      attachments: [],
      auditEvents: [initialAudit],
    };

    // Encrypt and persist with master password and BIP39 recovery wrapping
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

    // Set in-memory session, sync settings, and build search index
    await this.activateUnlockedSession(initialDomain, vaultKey, { syncAutofill: false });
    logger.info('Vault created and initialized successfully with BIP39 recovery wrap', {
      component: 'AppVaultService',
      vaultId,
    });

    return {
      recoveryPhrase,
    };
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
    const now = new Date().toISOString();
    const demoDomain: DecryptedVaultDomain = {
      metadata: {
        id: 'demo-ephemeral-vault',
        name: 'Demo Vault (Read & Explore)',
        createdAt: now,
        updatedAt: now,
        formatVersion: 1,
        cryptoProfile: 'aegis-v1',
      },
      settings: { ...DEFAULT_VAULT_SETTINGS },
      vaults: [
        {
          id: 'vault-personal',
          name: 'Personal Vault',
          description: 'Personal credentials, Indian banking & cards',
          icon: 'shield',
          color: '#0ea5e9',
          isDefault: true,
          createdAt: now,
        },
        {
          id: 'vault-work',
          name: 'Work & Dev',
          description: 'Developer SSH keys, GitHub & API tokens',
          icon: 'briefcase',
          color: '#6d4aff',
          createdAt: now,
        },
      ],
      items: generateDemoVaultItems(),
      folders: DEMO_FOLDERS.map((f) => ({ ...f })),
      attachments: [],
      auditEvents: [],
    };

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
      if (this.demoMode) {
        throw new ValidationError('The demo vault has no master password.');
      }
      const currentContainer = await this.repository.read();
      if (!currentContainer) {
        throw new VaultNotFoundError();
      }
      const verified = await unlockEncryptedVault(currentMasterPassword, currentContainer);
      this.cryptoProvider.memzero(verified.vaultKey);

      const now = new Date().toISOString();
      const idMap = new Map(domain.attachments.map((a) => [a.id, generateSecureId('att')]));
      const nextDomain: DecryptedVaultDomain = {
        ...remapAttachmentIds(domain, idMap),
        metadata: { ...domain.metadata, updatedAt: now },
        auditEvents: [
          { id: `audit-${Date.now()}-key-change`, action: 'master_password_changed', timestamp: now },
          ...domain.auditEvents,
        ],
      };

      const { container, vaultKey: newKey, recoveryPhrase } = await createEncryptedVault(
        newMasterPassword,
        nextDomain
      );

      const written: string[] = [];
      try {
        for (const att of domain.attachments) {
          const record = await this.repository.readAttachment?.(att.id);
          if (!record || !this.repository.saveAttachment) {
            throw new VaultCorruptedError(`The file "${att.filename}" can't be read, so the key was not changed.`);
          }
          const data = await decryptAttachmentBlob(record, oldKey, this.cryptoProvider);
          try {
            const blob = await encryptAttachmentBlob(data, newKey, this.cryptoProvider);
            const newId = idMap.get(att.id)!;
            await this.repository.saveAttachment({
              id: newId,
              nonce: blob.nonce,
              ciphertext: blob.ciphertext,
              sizeBytes: data.byteLength,
              checksumSha256: blob.checksumSha256,
              updatedAt: Date.now(),
            });
            written.push(newId);
          } finally {
            this.cryptoProvider.memzero(data);
          }
        }
        await this.repository.replaceAtomically(container);
      } catch (err) {
        for (const id of written) {
          await this.repository.deleteAttachment?.(id).catch(() => undefined);
        }
        this.cryptoProvider.memzero(newKey);
        throw err;
      }

      // From here the new container is the vault. Old copies are only cleaned up.
      this.cryptoProvider.memzero(oldKey);
      this.inMemoryVaultKey = newKey;
      this.inMemoryDomain = nextDomain;
      inMemorySearchIndex.buildIndex(nextDomain);
      for (const oldId of idMap.keys()) {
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
    let portableAttachments: PortableAttachmentInput[] | undefined = undefined;
    if (domain.attachments?.length && this.repository.readAttachment) {
      portableAttachments = [];
      for (const att of domain.attachments) {
        try {
          const { data } = await this.getDecryptedAttachment(att.id);
          portableAttachments.push({
            id: att.id,
            data,
            updatedAt: new Date(att.createdAt).getTime() || Date.now(),
          });
        } catch {
          // ignore unreadable
        }
      }
    }
    return await exportEncryptedVault(domain, backupPassword, undefined, undefined, portableAttachments);
  }

  async restoreVaultFromBackup(
    backupJson: string,
    backupPassword: string,
    newMasterPassword?: string
  ): Promise<{ recoveryPhrase: string }> {
    const importedDomain = await importEncryptedVault(backupJson, backupPassword);
    const {
      bundledAttachments: _ignoredBundled,
      restoredAttachmentBlobs,
      ...cleanDomain
    } = importedDomain;

    const effectiveMasterPassword = (newMasterPassword && newMasterPassword.trim()) || backupPassword;
    const { container, vaultKey, recoveryPhrase } = await createEncryptedVault(
      effectiveMasterPassword,
      cleanDomain
    );

    if (await this.repository.exists()) {
      await this.repository.replaceAtomically(container);
    } else {
      await this.repository.create(container);
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    stageEncryptedAutoBackup(JSON.stringify(container, null, 2));
    }

    await this.cryptoProvider.init();
    if (restoredAttachmentBlobs?.length && this.repository.saveAttachment) {
      for (const att of restoredAttachmentBlobs) {
        try {
          const encryptedAtt = await encryptAttachmentBlob(att.data, vaultKey, this.cryptoProvider);
          await this.repository.saveAttachment({
            id: att.id,
            nonce: encryptedAtt.nonce,
            ciphertext: encryptedAtt.ciphertext,
            sizeBytes: att.data.byteLength,
            checksumSha256: encryptedAtt.checksumSha256,
            updatedAt: att.updatedAt,
          });
        } finally {
          this.cryptoProvider.memzero(att.data);
        }
      }
    }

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
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    // 1. Decrypt and strictly validate the imported backup
    const importedDomain = await importEncryptedVault(backupJson, backupPassword);

    // Restore portable attachments re-encrypted under target vaultKey
    await this.cryptoProvider.init();
    if (importedDomain.restoredAttachmentBlobs?.length && this.repository.saveAttachment) {
      for (const blob of importedDomain.restoredAttachmentBlobs) {
        try {
          const reencrypted = await encryptAttachmentBlob(blob.data, vaultKey, this.cryptoProvider);
          await this.repository.saveAttachment({
            id: blob.id,
            nonce: reencrypted.nonce,
            ciphertext: reencrypted.ciphertext,
            sizeBytes: blob.data.byteLength,
            checksumSha256: reencrypted.checksumSha256,
            updatedAt: blob.updatedAt,
          });
        } catch (err) {
          logger.warn(`Failed to re-encrypt and restore attachment ${blob.id}`, {
            component: 'AppVaultService',
            error: err,
          });
        } finally {
          this.cryptoProvider.memzero(blob.data);
        }
      }
    } else if (importedDomain.bundledAttachments?.length && this.repository.saveAttachment) {
      // Legacy backup fallback
      for (const att of importedDomain.bundledAttachments) {
        try {
          await this.repository.saveAttachment(att);
        } catch (err) {
          logger.warn(`Failed to restore bundled attachment ${att.id}`, { component: 'AppVaultService', error: err });
        }
      }
    }

    const now = new Date().toISOString();
    let nextDomain: DecryptedVaultDomain;

    const {
      bundledAttachments: _ignoredBundled,
      restoredAttachmentBlobs: _ignoredBlobs,
      ...cleanImportedDomain
    } = importedDomain;

    if (mode === 'replace') {
      nextDomain = {
        ...cleanImportedDomain,
        metadata: {
          ...cleanImportedDomain.metadata,
          updatedAt: now,
        },
        auditEvents: [
          {
            id: `audit-${Date.now()}-import`,
            action: 'vault_imported_replace',
            timestamp: now,
          },
          ...cleanImportedDomain.auditEvents,
        ],
      };
    } else {
      // Merge mode: Add items, folders, and attachments that do not exist by ID
      const existingIds = new Set(domain.items.map((i) => i.id));
      const newItems = cleanImportedDomain.items.filter((i) => !existingIds.has(i.id));

      const existingFolderIds = new Set(domain.folders.map((f) => f.id));
      const newFolders = cleanImportedDomain.folders.filter((f) => !existingFolderIds.has(f.id));

      const existingAttIds = new Set((domain.attachments ?? []).map((a) => a.id));
      const newAttachments = (cleanImportedDomain.attachments ?? []).filter((a) => !existingAttIds.has(a.id));

      nextDomain = {
        ...domain,
        metadata: {
          ...domain.metadata,
          updatedAt: now,
        },
        items: [...domain.items, ...newItems],
        folders: [...domain.folders, ...newFolders],
        attachments: [...(domain.attachments ?? []), ...newAttachments],
        auditEvents: [
          {
            id: `audit-${Date.now()}-import-merge`,
            action: 'vault_imported_merge',
            timestamp: now,
            details: {
              itemsAdded: newItems.length,
            },
          },
          ...domain.auditEvents,
        ],
      };
    }

    // 2. Re-encrypt payload and atomically commit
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

    const now = new Date().toISOString();
    const existingIndex = domain.items.findIndex((i) => i.id === item.id);

    const updatedItem: VaultItemEnvelope = {
      ...item,
      updatedAt: now,
    };

    let nextItems: VaultItemEnvelope[];
    if (existingIndex >= 0) {
      nextItems = [...domain.items];
      nextItems[existingIndex] = updatedItem;
    } else {
      nextItems = [...domain.items, updatedItem];
    }

    const auditEvent: AuditEvent = {
      id: `audit-${Date.now()}-${item.id}`,
      action: existingIndex >= 0 ? 'item_updated' : 'item_created',
      timestamp: now,
      details: {
        itemType: item.type,
      },
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      auditEvents: [auditEvent, ...domain.auditEvents],
    };

    await this.persistDomain(nextDomain);

    logger.info(`Vault item saved (${item.type})`, { component: 'AppVaultService', itemId: item.id });
  }

  async saveItemsBulk(
    items: readonly VaultItemEnvelope[],
    newFolders: readonly VaultFolder[] = []
  ): Promise<number> {
    if (items.length === 0) return 0;
    const { domain } = this.ensureUnlocked();
    const now = new Date().toISOString();

    const itemMap = new Map<string, VaultItemEnvelope>();
    for (const existing of domain.items) {
      itemMap.set(existing.id, existing);
    }
    for (const item of items) {
      itemMap.set(item.id, { ...item, updatedAt: now });
    }

    const auditEvent: AuditEvent = {
      id: `audit-${Date.now()}-bulk-${items.length}`,
      action: 'item_created',
      timestamp: now,
      details: {
        itemType: 'bulk_import',
        count: items.length,
      },
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: Array.from(itemMap.values()),
      folders: [
        ...domain.folders,
        ...newFolders.filter((f) => !domain.folders.some((existing) => existing.id === f.id)),
      ],
      auditEvents: [auditEvent, ...domain.auditEvents],
    };

    await this.persistDomain(nextDomain);
    logger.info(`Bulk saved ${items.length} vault items in 1 atomic write`, {
      component: 'AppVaultService',
      count: items.length,
    });
    return items.length;
  }

  /** What the Delete buttons do: the item waits in the bin for 30 days. */
  async moveItemToTrash(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const now = new Date().toISOString();
    if (!domain.items.some((i) => i.id === itemId)) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }
    await this.persistDomain({
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      items: domain.items.map((i) => (i.id === itemId ? toTrash(i, now) : i)),
      auditEvents: [
        { id: `audit-${Date.now()}-${itemId}-bin`, action: 'item_deleted', timestamp: now },
        ...domain.auditEvents,
      ],
    });
  }

  async restoreItemFromTrash(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const now = new Date().toISOString();
    await this.persistDomain({
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      items: domain.items.map((i) => (i.id === itemId && isInTrash(i) ? fromTrash(i, now) : i)),
    });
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

    const now = new Date().toISOString();
    const targetItem = domain.items.find((i) => i.id === itemId);
    const nextItems = domain.items.filter((i) => i.id !== itemId);

    // Clean up any associated attachments to prevent orphaned records in storage
    const targetAttachmentIds = new Set<string>(targetItem?.attachmentIds ?? []);
    for (const att of domain.attachments ?? []) {
      if (att.linkedItemId === itemId) {
        targetAttachmentIds.add(att.id);
      }
    }

    if (targetAttachmentIds.size > 0 && this.repository.deleteAttachment) {
      for (const attId of targetAttachmentIds) {
        try {
          await this.repository.deleteAttachment(attId);
        } catch (err) {
          logger.warn(`Failed to delete orphaned attachment blob ${attId}`, { component: 'AppVaultService', error: err });
        }
      }
    }

    const nextAttachments = (domain.attachments ?? []).filter((a) => !targetAttachmentIds.has(a.id));

    const auditEvent: AuditEvent = {
      id: `audit-${Date.now()}-${itemId}`,
      action: 'item_deleted',
      timestamp: now,
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      attachments: nextAttachments,
      auditEvents: [auditEvent, ...domain.auditEvents],
    };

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
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const trimmed = name.trim();
    if (!trimmed) {
      throw new ValidationError('Folder name cannot be empty');
    }

    if (parentId && !domain.folders.some((f) => f.id === parentId)) {
      throw new ValidationError(`Parent folder ${parentId} does not exist`);
    }

    const now = new Date().toISOString();
    const newFolder: VaultFolder = {
      id: generateSecureId('folder'),
      name: trimmed,
      createdAt: now,
      updatedAt: now,
      ...(parentId ? { parentId } : {}),
    };

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      folders: [...domain.folders, newFolder],
      auditEvents: [
        {
          id: `audit-${Date.now()}-folder-create`,
          action: 'folder_created',
          timestamp: now,
          details: { name: trimmed },
        },
        ...domain.auditEvents,
      ],
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);

    return newFolder;
  }

  async updateFolder(folderId: string, updates: Partial<VaultFolder>): Promise<VaultFolder> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const index = domain.folders.findIndex((f) => f.id === folderId);
    if (index === -1) {
      throw new ValidationError(`Folder with id ${folderId} not found`);
    }

    const existing = domain.folders[index]!;

    // If changing parent, validate no circular dependencies
    if (updates.parentId !== undefined && updates.parentId !== existing.parentId) {
      const isValid = validateFolderMove(domain.folders, folderId, updates.parentId);
      if (!isValid) {
        throw new ValidationError('Cannot move folder into itself or one of its subfolders');
      }
    }

    const now = new Date().toISOString();
    const updatedFolder: VaultFolder = {
      ...existing,
      ...updates,
      updatedAt: now,
    };

    const nextFolders = [...domain.folders];
    nextFolders[index] = updatedFolder;

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      folders: nextFolders,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);

    return updatedFolder;
  }

  async deleteFolder(
    folderId: string,
    deleteItemsOption: 'move_to_root' | 'delete_all' = 'move_to_root'
  ): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const folder = domain.folders.find((f) => f.id === folderId);
    if (!folder) {
      throw new ValidationError(`Folder with id ${folderId} not found`);
    }

    const descendantIds = new Set([folderId, ...getDescendantFolderIds(domain.folders, folderId)]);
    const now = new Date().toISOString();

    let nextItems: VaultItemEnvelope[];
    if (deleteItemsOption === 'delete_all') {
      nextItems = domain.items.map((i) => {
        if (!i.folderId || !descendantIds.has(i.folderId)) return i;
        const { folderId: _folderId, ...rest } = i;
        return toTrash(rest, now);
      });
    } else {
      // Move to root
      nextItems = domain.items.map((i) => {
        if (i.folderId && descendantIds.has(i.folderId)) {
          const { folderId: _, ...rest } = i;
          return { ...rest, updatedAt: now } as VaultItemEnvelope;
        }
        return i;
      });
    }

    const nextFolders = domain.folders.filter((f) => !descendantIds.has(f.id));

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      folders: nextFolders,
      auditEvents: [
        {
          id: `audit-${Date.now()}-folder-del`,
          action: 'folder_deleted',
          timestamp: now,
          details: { folderName: folder.name, deleteOption: deleteItemsOption },
        },
        ...domain.auditEvents,
      ],
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);
  }

  // --- Password History Operations ---

  async restorePasswordFromHistory(itemId: string, historyEntryId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const item = domain.items.find((i) => i.id === itemId);
    if (!item) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }

    const payload = item.payload as Partial<LoginPayload>;
    const history = item.passwordHistory ?? [];
    const entry = history.find((h) => h.id === historyEntryId);
    if (!entry) {
      throw new ValidationError('Password history entry not found');
    }

    const currentPassword = payload.password;
    const now = new Date().toISOString();

    // Push current password to history before restoring
    const nextHistory = [
      ...(currentPassword
        ? [{ id: `hist-${Date.now()}`, password: currentPassword, archivedAt: now }]
        : []),
      ...history.filter((h) => h.id !== historyEntryId),
    ].slice(0, 10);

    const nextPayload: Record<string, unknown> = {
      ...payload,
      password: entry.password,
    };

    await this.saveItem({
      ...item,
      payload: nextPayload,
      passwordHistory: nextHistory,
    });
  }

  async deletePasswordHistoryEntry(itemId: string, historyEntryId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const item = domain.items.find((i) => i.id === itemId);
    if (!item) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }

    const history = item.passwordHistory ?? [];
    const nextHistory = history.filter((h) => h.id !== historyEntryId);

    await this.saveItem({
      ...item,
      passwordHistory: nextHistory,
    });
  }

  async clearPasswordHistory(itemId: string): Promise<void> {
    const { domain } = this.ensureUnlocked();
    const item = domain.items.find((i) => i.id === itemId);
    if (!item) {
      throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
    }

    await this.saveItem({
      ...item,
      passwordHistory: [],
    });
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
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    validateAttachmentSize(file.data.byteLength);

    const attachmentId = generateSecureId('att');
    const now = new Date().toISOString();

    const encryptedBlob = await encryptAttachmentBlob(file.data, vaultKey, this.cryptoProvider);

    if (this.repository.saveAttachment) {
      await this.repository.saveAttachment({
        id: attachmentId,
        nonce: encryptedBlob.nonce,
        ciphertext: encryptedBlob.ciphertext,
        sizeBytes: file.data.byteLength,
        checksumSha256: encryptedBlob.checksumSha256,
        updatedAt: Date.now(),
      });
    }

    const metadata: AttachmentMetadata = {
      id: attachmentId,
      filename: file.filename,
      mediaType: file.mediaType,
      sizeBytes: file.data.byteLength,
      createdAt: now,
    };

    let nextItems = domain.items;
    if (itemId) {
      nextItems = domain.items.map((i) => {
        if (i.id === itemId) {
          const prevAttachments = i.attachmentIds ?? [];
          return {
            ...i,
            attachmentIds: [...prevAttachments, attachmentId],
            updatedAt: now,
          };
        }
        return i;
      });
    }

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      attachments: [...domain.attachments, metadata],
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    logger.info(`Attachment added: ${file.filename} (${file.data.byteLength} bytes)`, {
      component: 'AppVaultService',
    });

    return metadata;
  }

  async getDecryptedAttachment(
    attachmentId: string
  ): Promise<{ data: Uint8Array; metadata: AttachmentMetadata }> {
    await this.cryptoProvider.init();
    const { domain, vaultKey } = this.ensureUnlocked();
    const metadata = domain.attachments.find((a) => a.id === attachmentId);
    if (!metadata) {
      throw new VaultItemNotFoundError(`Attachment ${attachmentId} not found in vault manifest`);
    }

    if (!this.repository.readAttachment) {
      throw new VaultCorruptedError('Attachment repository read not supported');
    }

    const record = await this.repository.readAttachment(attachmentId);
    if (!record) {
      throw new VaultCorruptedError(`Attachment data for ${attachmentId} missing from storage`);
    }

    const data = await decryptAttachmentBlob(record, vaultKey, this.cryptoProvider);
    return { data, metadata };
  }

  async deleteAttachment(attachmentId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();

    if (this.repository.deleteAttachment) {
      await this.repository.deleteAttachment(attachmentId);
    }

    const nextItems = domain.items.map((i) => {
      if (i.attachmentIds?.includes(attachmentId)) {
        return {
          ...i,
          attachmentIds: i.attachmentIds.filter((id) => id !== attachmentId),
          updatedAt: now,
        };
      }
      return i;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      attachments: domain.attachments.filter((a) => a.id !== attachmentId),
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    logger.info(`Attachment deleted: ${attachmentId}`, { component: 'AppVaultService' });
  }

  async getAttachmentTotalBytes(): Promise<number> {
    const domain = this.inMemoryDomain;
    if (!domain) return 0;
    return domain.attachments.reduce((sum, a) => sum + a.sizeBytes, 0);
  }

  async toggleFavoriteAttachment(attachmentId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();
    const nextAttachments = domain.attachments.map((att) => {
      if (att.id === attachmentId) {
        return {
          ...att,
          favorite: !att.favorite,
        };
      }
      return att;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      attachments: nextAttachments,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Toggled favorite on attachment ${attachmentId}`, { component: 'AppVaultService' });
  }

  async linkAttachmentToItem(attachmentId: string, itemId: string | null): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();
    const targetItem = itemId ? domain.items.find((i) => i.id === itemId) : null;

    const nextAttachments = domain.attachments.map((att) => {
      if (att.id === attachmentId) {
        return {
          ...att,
          linkedItemId: itemId ?? undefined,
          linkedItemTitle: targetItem ? targetItem.title : undefined,
        };
      }
      return att;
    });

    const nextItems = domain.items.map((i) => {
      const hasAttachment = i.attachmentIds?.includes(attachmentId);
      if (itemId && i.id === itemId) {
        if (!hasAttachment) {
          return {
            ...i,
            attachmentIds: [...(i.attachmentIds ?? []), attachmentId],
            updatedAt: now,
          };
        }
      } else if (hasAttachment && (!itemId || i.id !== itemId)) {
        return {
          ...i,
          attachmentIds: i.attachmentIds?.filter((id) => id !== attachmentId),
          updatedAt: now,
        };
      }
      return i;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
      attachments: nextAttachments,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Attachment ${attachmentId} link updated to item ${itemId}`, { component: 'AppVaultService' });
  }

  async linkItemToItem(sourceItemId: string, targetItemId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();

    const nextItems = domain.items.map((item) => {
      if (item.id === sourceItemId) {
        const existing = item.linkedItemIds ?? [];
        if (!existing.includes(targetItemId)) {
          return {
            ...item,
            linkedItemIds: [...existing, targetItemId],
            updatedAt: now,
          };
        }
      }
      if (item.id === targetItemId) {
        const existing = item.linkedItemIds ?? [];
        if (!existing.includes(sourceItemId)) {
          return {
            ...item,
            linkedItemIds: [...existing, sourceItemId],
            updatedAt: now,
          };
        }
      }
      return item;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    this.inMemoryDomain = nextDomain;
    useUiStore.getState().incrementVaultRevision();
    logger.info(`Linked items ${sourceItemId} <-> ${targetItemId}`, { component: 'AppVaultService' });
  }

  async unlinkItemFromItem(sourceItemId: string, targetItemId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();

    const nextItems = domain.items.map((item) => {
      if (item.id === sourceItemId) {
        return {
          ...item,
          linkedItemIds: item.linkedItemIds?.filter((id) => id !== targetItemId),
          updatedAt: now,
        };
      }
      if (item.id === targetItemId) {
        return {
          ...item,
          linkedItemIds: item.linkedItemIds?.filter((id) => id !== sourceItemId),
          updatedAt: now,
        };
      }
      return item;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));

    await this.persistDomain(nextDomain);
    useUiStore.getState().bumpVaultRevision();
    logger.info(`Unlinked items ${sourceItemId} <-> ${targetItemId}`, { component: 'AppVaultService' });
  }

  async renamePrimaryVault(newName: string): Promise<void> {
    const trimmed = newName.trim();
    if (!trimmed) throw new Error('Vault name cannot be empty.');
    const { domain } = this.ensureUnlocked();
    const now = new Date().toISOString();
    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        name: trimmed,
        updatedAt: now,
      },
    };
    await this.persistDomain(nextDomain);
    useSessionStore.getState().setVaultName(trimmed);
  }

  async renameVaultRecord(vaultId: string, newName: string): Promise<void> {
    const trimmed = newName.trim();
    if (!trimmed) throw new Error('Vault name cannot be empty.');
    const { domain } = this.ensureUnlocked();
    const now = new Date().toISOString();
    const currentVaults = domain.vaults ?? this.getVaultRecords();
    const nextVaults = currentVaults.map((v) =>
      v.id === vaultId ? { ...v, name: trimmed } : v
    );
    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      vaults: nextVaults,
    };
    await this.persistDomain(nextDomain);
  }

  async reorderItems(orderedIds: readonly string[]): Promise<void> {
    const { domain } = this.ensureUnlocked();

    const orderMap = new Map<string, number>();
    orderedIds.forEach((id, idx) => orderMap.set(id, idx));

    const now = new Date().toISOString();
    const nextItems = domain.items.map((item) => {
      const nextOrder = orderMap.get(item.id);
      if (nextOrder === undefined) return item;
      return {
        ...item,
        sortOrder: nextOrder,
        updatedAt: now,
      };
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: {
        ...domain.metadata,
        updatedAt: now,
      },
      items: nextItems,
    };

    await this.persistDomain(nextDomain);
    logger.info(`Reordered ${orderedIds.length} vault items`, { component: 'AppVaultService' });
  }

  getVaultRecords(): VaultRecord[] {
    const domain = this.inMemoryDomain;
    if (!domain) return [];
    if (domain.vaults && domain.vaults.length > 0) {
      return [...domain.vaults];
    }
    return [
      {
        id: 'vault-personal',
        name: 'Personal Vault',
        description: 'Primary private vault for logins and personal records',
        color: '#12855a',
        isDefault: true,
        createdAt: domain.metadata.createdAt,
      },
    ];
  }

  async createVaultRecord(input: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
  }): Promise<VaultRecord> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) throw new VaultNotFoundError();

    const now = new Date().toISOString();
    const newVault: VaultRecord = {
      id: generateSecureId('vault'),
      name: input.name.trim(),
      ...(input.description?.trim() ? { description: input.description.trim() } : {}),
      color: input.color ?? '#6d4aff',
      icon: input.icon ?? 'shield',
      createdAt: now,
    };

    const currentVaults = domain.vaults ?? this.getVaultRecords();
    const nextVaults = [...currentVaults, newVault];

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      vaults: nextVaults,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    this.notify();

    return newVault;
  }

  async deleteVaultRecord(vaultId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) throw new VaultNotFoundError();

    const now = new Date().toISOString();
    const currentVaults = domain.vaults ?? this.getVaultRecords();
    const nextVaults = currentVaults.filter((v) => v.id !== vaultId);

    // Reassign items from deleted vault to default vault
    const defaultVaultId = nextVaults.find((v) => v.isDefault)?.id ?? nextVaults[0]?.id ?? 'vault-personal';
    const nextItems = domain.items.map((item) => {
      if (item.vaultId === vaultId) {
        return { ...item, vaultId: defaultVaultId, updatedAt: now };
      }
      return item;
    });

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      vaults: nextVaults,
      items: nextItems,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    this.notify();
  }

  async clearAllItems(vaultId?: string): Promise<{ deletedCount: number }> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) throw new VaultNotFoundError();

    const now = new Date().toISOString();
    let nextItems: VaultItemEnvelope[];
    let deletedCount = 0;

    if (!vaultId || vaultId === 'all') {
      deletedCount = domain.items.length;
      nextItems = [];
      if (this.repository.deleteAttachment) {
        for (const att of domain.attachments) {
          try {
            await this.repository.deleteAttachment(att.id);
          } catch {
            // ignore
          }
        }
      }
    } else {
      nextItems = domain.items.filter((i) => {
        const matches = i.vaultId === vaultId || (!i.vaultId && vaultId === 'vault-personal');
        if (matches) deletedCount++;
        return !matches;
      });
    }

    const nextAttachments = (!vaultId || vaultId === 'all') ? [] : domain.attachments;

    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      items: nextItems,
      attachments: nextAttachments,
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    inMemorySearchIndex.buildIndex(nextDomain);
    this.notify();
    await this.syncNativeAutofillIndex(nextDomain);

    logger.warn('Cleared vault items', {
      component: 'AppVaultService',
      deletedCount,
      ...(vaultId ? { vaultId } : {}),
    });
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
    logger.warn('Entire vault and attachments permanently purged from storage', {
      component: 'AppVaultService',
    });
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
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const contactId = generateSecureId('contact');
    const now = new Date().toISOString();

    const itemsToGrant = input.accessLevel === 'selected'
      ? domain.items.filter((i) =>
          ['bank_account', 'credit_card', 'identity', 'insurance', 'emergency_contact', 'secure_note'].includes(i.type) ||
          i.favorite
        ).filter((i) => !isInTrash(i))
      : domain.items.filter((i) => !isInTrash(i));

    const contact: EmergencyContact = {
      id: contactId,
      name: input.name.trim(),
      email: input.email.trim(),
      relationship: input.relationship?.trim(),
      accessLevel: input.accessLevel,
      waitPeriodDays: input.waitPeriodDays,
      status: 'active',
      createdAt: now,
    };

    const grantJson = await createEmergencyGrantPackage(
      itemsToGrant,
      contact,
      domain.metadata.name,
      emergencyPin,
      this.cryptoProvider
    );

    const contactWithGrant: EmergencyContact = {
      ...contact,
      grantData: grantJson,
    };

    const existingContacts = domain.emergencyContacts ?? [];
    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      emergencyContacts: [...existingContacts, contactWithGrant],
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    this.notify();

    logger.info(`Emergency contact added: ${contact.name} (${contact.email})`, {
      component: 'AppVaultService',
      contactId,
    });

    return { contact: contactWithGrant, grantJson };
  }

  async deleteEmergencyContact(contactId: string): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();
    const existingContacts = domain.emergencyContacts ?? [];
    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      emergencyContacts: existingContacts.filter((c) => c.id !== contactId),
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    this.notify();

    logger.info(`Emergency contact deleted: ${contactId}`, {
      component: 'AppVaultService',
    });
  }

  async updateEmergencyContactStatus(
    contactId: string,
    status: EmergencyContact['status'],
    requestDate?: string | undefined
  ): Promise<void> {
    const { domain, vaultKey } = this.ensureUnlocked();
    const currentContainer = await this.repository.read();
    if (!currentContainer) {
      throw new VaultNotFoundError();
    }

    const now = new Date().toISOString();
    const existingContacts = domain.emergencyContacts ?? [];
    const nextDomain: DecryptedVaultDomain = {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      emergencyContacts: existingContacts.map((c): EmergencyContact => {
        if (c.id === contactId) {
          return {
            ...c,
            status,
            requestDate: requestDate !== undefined ? requestDate : c.requestDate,
          };
        }
        return c;
      }),
    };

    const nextContainer = await reencryptVaultPayload(nextDomain, vaultKey, currentContainer);
    await this.repository.replaceAtomically(nextContainer);
    stageEncryptedAutoBackup(JSON.stringify(nextContainer, null, 2));
    this.inMemoryDomain = nextDomain;
    this.notify();

    logger.info(`Emergency contact status updated: ${contactId} -> ${status}`, {
      component: 'AppVaultService',
    });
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
