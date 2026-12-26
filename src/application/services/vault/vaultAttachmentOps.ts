import { generateSecureId } from '@/lib/security/ids';
import {
  decryptAttachmentBlob,
  encryptAttachmentBlob,
  validateAttachmentSize,
} from '@/domain/attachments/attachmentEngine';
import { VaultCorruptedError, VaultItemNotFoundError } from '@/lib/errors/VaultError';
import type { AttachmentMetadata, DecryptedVaultDomain } from '@/domain/vault/types';
import type { SodiumCryptoProvider as CryptoProvider } from '@/security/crypto/SodiumCryptoProvider';
import type { VaultRepository } from '@/storage/ports/VaultRepository';

export async function addAttachmentToDomain(
  domain: DecryptedVaultDomain,
  vaultKey: Uint8Array,
  repository: VaultRepository,
  cryptoProvider: CryptoProvider,
  file: { filename: string; mediaType: string; data: Uint8Array },
  itemId?: string
): Promise<{ nextDomain: DecryptedVaultDomain; metadata: AttachmentMetadata }> {
  validateAttachmentSize(file.data.byteLength);

  const attachmentId = generateSecureId('att');
  const now = new Date().toISOString();
  const encryptedBlob = await encryptAttachmentBlob(file.data, vaultKey, cryptoProvider);

  if (repository.saveAttachment) {
    await repository.saveAttachment({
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

  return {
    metadata,
    nextDomain: {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      items: nextItems,
      attachments: [...domain.attachments, metadata],
    },
  };
}

export async function readDecryptedAttachment(
  domain: DecryptedVaultDomain,
  vaultKey: Uint8Array,
  repository: VaultRepository,
  cryptoProvider: CryptoProvider,
  attachmentId: string
): Promise<{ data: Uint8Array; metadata: AttachmentMetadata }> {
  const metadata = domain.attachments.find((a) => a.id === attachmentId);
  if (!metadata) {
    throw new VaultItemNotFoundError(`Attachment ${attachmentId} not found in vault manifest`);
  }

  if (!repository.readAttachment) {
    throw new VaultCorruptedError('Attachment repository read not supported');
  }

  const record = await repository.readAttachment(attachmentId);
  if (!record) {
    throw new VaultCorruptedError(`Attachment data for ${attachmentId} missing from storage`);
  }

  const data = await decryptAttachmentBlob(record, vaultKey, cryptoProvider);
  return { data, metadata };
}

export async function buildDeleteAttachmentDomain(
  domain: DecryptedVaultDomain,
  repository: VaultRepository,
  attachmentId: string
): Promise<DecryptedVaultDomain> {
  const now = new Date().toISOString();

  if (repository.deleteAttachment) {
    await repository.deleteAttachment(attachmentId);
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

  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: nextItems,
    attachments: domain.attachments.filter((a) => a.id !== attachmentId),
  };
}

export function buildToggleFavoriteAttachmentDomain(
  domain: DecryptedVaultDomain,
  attachmentId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    attachments: domain.attachments.map((att) =>
      att.id === attachmentId ? { ...att, favorite: !att.favorite } : att
    ),
  };
}

export function buildLinkAttachmentToItemDomain(
  domain: DecryptedVaultDomain,
  attachmentId: string,
  itemId: string | null
): DecryptedVaultDomain {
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

  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: nextItems,
    attachments: nextAttachments,
  };
}
