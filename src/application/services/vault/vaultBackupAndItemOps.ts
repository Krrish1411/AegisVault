import { generateSecureId } from '@/lib/security/ids';
import {
  decryptAttachmentBlob,
  encryptAttachmentBlob,
} from '@/domain/attachments/attachmentEngine';
import { fromTrash, isInTrash, toTrash } from '@/domain/organization/trash';
import { remapAttachmentIds } from '@/security/crypto/vaultKeyRotation';
import { createEncryptedVault } from '@/security/crypto/vaultCrypto';
import { VaultCorruptedError, VaultItemNotFoundError } from '@/lib/errors/VaultError';
import { logger } from '@/lib/logger';
import type {
  AuditEvent,
  DecryptedVaultDomain,
  VaultFolder,
  VaultItemEnvelope,
} from '@/domain/vault/types';
import type { EncryptedVaultContainer } from '@/security/crypto/types';
import type { SodiumCryptoProvider as CryptoProvider } from '@/security/crypto/SodiumCryptoProvider';
import type { VaultRepository } from '@/storage/ports/VaultRepository';

export async function rotateMasterPasswordAndAttachments(
  domain: DecryptedVaultDomain,
  oldKey: Uint8Array,
  newMasterPassword: string,
  repository: VaultRepository,
  cryptoProvider: CryptoProvider
): Promise<{
  container: EncryptedVaultContainer;
  newKey: Uint8Array;
  nextDomain: DecryptedVaultDomain;
  recoveryPhrase: string;
  oldAttachmentIds: string[];
}> {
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
      const record = await repository.readAttachment?.(att.id);
      if (!record || !repository.saveAttachment) {
        throw new VaultCorruptedError(
          `The file "${att.filename}" can't be read, so the key was not changed.`
        );
      }
      const data = await decryptAttachmentBlob(record, oldKey, cryptoProvider);
      try {
        const blob = await encryptAttachmentBlob(data, newKey, cryptoProvider);
        const newId = idMap.get(att.id)!;
        await repository.saveAttachment({
          id: newId,
          nonce: blob.nonce,
          ciphertext: blob.ciphertext,
          sizeBytes: data.byteLength,
          checksumSha256: blob.checksumSha256,
          updatedAt: Date.now(),
        });
        written.push(newId);
      } finally {
        cryptoProvider.memzero(data);
      }
    }
    await repository.replaceAtomically(container);
  } catch (err) {
    for (const id of written) {
      await repository.deleteAttachment?.(id).catch(() => undefined);
    }
    cryptoProvider.memzero(newKey);
    throw err;
  }

  return {
    container,
    newKey,
    nextDomain,
    recoveryPhrase,
    oldAttachmentIds: Array.from(idMap.keys()),
  };
}

export async function restoreBundledOrPortableAttachments(
  importedDomain: {
    restoredAttachmentBlobs?: ReadonlyArray<{ id: string; data: Uint8Array; updatedAt: number }> | undefined;
    bundledAttachments?: ReadonlyArray<{
      id: string;
      nonce: Uint8Array | string;
      ciphertext: Uint8Array | string;
      sizeBytes: number;
      checksumSha256: string;
      updatedAt: number;
    }> | undefined;
  },
  vaultKey: Uint8Array,
  repository: VaultRepository,
  cryptoProvider: CryptoProvider
): Promise<void> {
  if (!repository.saveAttachment) return;
  await cryptoProvider.init();
  if (importedDomain.restoredAttachmentBlobs?.length) {
    for (const blob of importedDomain.restoredAttachmentBlobs) {
      try {
        const reencrypted = await encryptAttachmentBlob(blob.data, vaultKey, cryptoProvider);
        await repository.saveAttachment({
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
        cryptoProvider.memzero(blob.data);
      }
    }
  } else if (importedDomain.bundledAttachments?.length) {
    for (const att of importedDomain.bundledAttachments) {
      try {
        await repository.saveAttachment(att as Parameters<NonNullable<VaultRepository['saveAttachment']>>[0]);
      } catch (err) {
        logger.warn(`Failed to restore bundled attachment ${att.id}`, {
          component: 'AppVaultService',
          error: err,
        });
      }
    }
  }
}

export function buildImportedDomain(
  currentDomain: DecryptedVaultDomain,
  cleanImportedDomain: DecryptedVaultDomain,
  mode: 'replace' | 'merge'
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  if (mode === 'replace') {
    return {
      ...cleanImportedDomain,
      metadata: { ...cleanImportedDomain.metadata, updatedAt: now },
      auditEvents: [
        { id: `audit-${Date.now()}-import`, action: 'vault_imported_replace', timestamp: now },
        ...cleanImportedDomain.auditEvents,
      ],
    };
  }
  const existingIds = new Set(currentDomain.items.map((i) => i.id));
  const newItems = cleanImportedDomain.items.filter((i) => !existingIds.has(i.id));
  const existingFolderIds = new Set(currentDomain.folders.map((f) => f.id));
  const newFolders = cleanImportedDomain.folders.filter((f) => !existingFolderIds.has(f.id));
  const existingAttIds = new Set((currentDomain.attachments ?? []).map((a) => a.id));
  const newAttachments = (cleanImportedDomain.attachments ?? []).filter(
    (a) => !existingAttIds.has(a.id)
  );
  return {
    ...currentDomain,
    metadata: { ...currentDomain.metadata, updatedAt: now },
    items: [...currentDomain.items, ...newItems],
    folders: [...currentDomain.folders, ...newFolders],
    attachments: [...(currentDomain.attachments ?? []), ...newAttachments],
    auditEvents: [
      {
        id: `audit-${Date.now()}-import-merge`,
        action: 'vault_imported_merge',
        timestamp: now,
        details: { itemsAdded: newItems.length },
      },
      ...currentDomain.auditEvents,
    ],
  };
}

export function buildSaveItemDomain(
  domain: DecryptedVaultDomain,
  item: VaultItemEnvelope
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  const existingIndex = domain.items.findIndex((i) => i.id === item.id);
  const updatedItem: VaultItemEnvelope = { ...item, updatedAt: now };
  const nextItems =
    existingIndex >= 0
      ? domain.items.map((it, idx) => (idx === existingIndex ? updatedItem : it))
      : [...domain.items, updatedItem];
  const auditEvent: AuditEvent = {
    id: `audit-${Date.now()}-${item.id}`,
    action: existingIndex >= 0 ? 'item_updated' : 'item_created',
    timestamp: now,
    details: { itemType: item.type },
  };
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: nextItems,
    auditEvents: [auditEvent, ...domain.auditEvents],
  };
}

export function buildSaveItemsBulkDomain(
  domain: DecryptedVaultDomain,
  items: readonly VaultItemEnvelope[],
  newFolders: readonly VaultFolder[] = []
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  const itemMap = new Map<string, VaultItemEnvelope>();
  for (const existing of domain.items) itemMap.set(existing.id, existing);
  for (const item of items) itemMap.set(item.id, { ...item, updatedAt: now });
  const auditEvent: AuditEvent = {
    id: `audit-${Date.now()}-bulk-${items.length}`,
    action: 'item_created',
    timestamp: now,
    details: { itemType: 'bulk_import', count: items.length },
  };
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: Array.from(itemMap.values()),
    folders: [
      ...domain.folders,
      ...newFolders.filter((f) => !domain.folders.some((existing) => existing.id === f.id)),
    ],
    auditEvents: [auditEvent, ...domain.auditEvents],
  };
}

export function buildMoveToTrashDomain(
  domain: DecryptedVaultDomain,
  itemId: string
): DecryptedVaultDomain {
  if (!domain.items.some((i) => i.id === itemId)) {
    throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
  }
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: domain.items.map((i) => (i.id === itemId ? toTrash(i, now) : i)),
    auditEvents: [
      { id: `audit-${Date.now()}-${itemId}-bin`, action: 'item_deleted', timestamp: now },
      ...domain.auditEvents,
    ],
  };
}

export function buildRestoreFromTrashDomain(
  domain: DecryptedVaultDomain,
  itemId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: domain.items.map((i) => (i.id === itemId && isInTrash(i) ? fromTrash(i, now) : i)),
  };
}

import { FORMAT_VERSION, CRYPTO_PROFILE } from '@/security/serialization/vaultSerializer';
import { DEFAULT_VAULT_SETTINGS, type VaultSettings } from '@/domain/vault/types';
import { generateRecoveryPhrase } from '@/security/crypto/bip39';
import type { PortableAttachmentInput } from '@/security/export/vaultExport';

export function buildInitialVaultDomain(
  vaultName: string,
  settings?: Partial<VaultSettings>,
  providedRecoveryPhrase?: string
): { initialDomain: DecryptedVaultDomain; vaultId: string; recoveryPhrase: string } {
  const vaultId = generateSecureId('vault');
  const now = new Date().toISOString();
  const recoveryPhrase = providedRecoveryPhrase ? providedRecoveryPhrase.trim() : generateRecoveryPhrase();
  const initialDomain: DecryptedVaultDomain = {
    metadata: {
      id: vaultId,
      name: vaultName,
      createdAt: now,
      updatedAt: now,
      formatVersion: FORMAT_VERSION,
      cryptoProfile: CRYPTO_PROFILE,
    },
    settings: { ...DEFAULT_VAULT_SETTINGS, ...settings },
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
    auditEvents: [
      { id: `audit-${Date.now()}-init`, action: 'vault_created', timestamp: now, details: { vaultName } },
    ],
  };
  return { initialDomain, vaultId, recoveryPhrase };
}

export async function collectPortableAttachments(
  domain: DecryptedVaultDomain,
  repository: VaultRepository,
  readAttachment: (id: string) => Promise<{ data: Uint8Array }>
): Promise<PortableAttachmentInput[] | undefined> {
  if (!domain.attachments?.length || !repository.readAttachment) return undefined;
  const out: PortableAttachmentInput[] = [];
  for (const att of domain.attachments) {
    try {
      const { data } = await readAttachment(att.id);
      out.push({ id: att.id, data, updatedAt: new Date(att.createdAt).getTime() || Date.now() });
    } catch {
      // ignore unreadable
    }
  }
  return out;
}

export async function saveRestoredFreshAttachments(
  blobs: ReadonlyArray<{ id: string; data: Uint8Array; updatedAt: number }> | undefined,
  vaultKey: Uint8Array,
  repository: VaultRepository,
  cryptoProvider: CryptoProvider
): Promise<void> {
  if (!blobs?.length || !repository.saveAttachment) return;
  await cryptoProvider.init();
  for (const att of blobs) {
    try {
      const encryptedAtt = await encryptAttachmentBlob(att.data, vaultKey, cryptoProvider);
      await repository.saveAttachment({
        id: att.id,
        nonce: encryptedAtt.nonce,
        ciphertext: encryptedAtt.ciphertext,
        sizeBytes: att.data.byteLength,
        checksumSha256: encryptedAtt.checksumSha256,
        updatedAt: att.updatedAt,
      });
    } finally {
      cryptoProvider.memzero(att.data);
    }
  }
}

export async function buildDeleteItemDomain(
  domain: DecryptedVaultDomain,
  repository: VaultRepository,
  itemId: string
): Promise<DecryptedVaultDomain> {
  const now = new Date().toISOString();
  const targetItem = domain.items.find((i) => i.id === itemId);
  const nextItems = domain.items.filter((i) => i.id !== itemId);
  const targetAttachmentIds = new Set<string>(targetItem?.attachmentIds ?? []);
  for (const att of domain.attachments ?? []) {
    if (att.linkedItemId === itemId) targetAttachmentIds.add(att.id);
  }
  if (targetAttachmentIds.size > 0 && repository.deleteAttachment) {
    for (const attId of targetAttachmentIds) {
      try {
        await repository.deleteAttachment(attId);
      } catch (err) {
        logger.warn(`Failed to delete orphaned attachment blob ${attId}`, {
          component: 'AppVaultService',
          error: err,
        });
      }
    }
  }
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: nextItems,
    attachments: (domain.attachments ?? []).filter((a) => !targetAttachmentIds.has(a.id)),
    auditEvents: [
      { id: `audit-${Date.now()}-${itemId}`, action: 'item_deleted', timestamp: now },
      ...domain.auditEvents,
    ],
  };
}
