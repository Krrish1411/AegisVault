import { generateSecureId } from '@/lib/security/ids';
import {
  getDescendantFolderIds,
  validateFolderMove,
} from '@/domain/organization/folderTree';
import { toTrash } from '@/domain/organization/trash';
import { ValidationError } from '@/lib/errors/VaultError';
import type {
  DecryptedVaultDomain,
  VaultFolder,
  VaultItemEnvelope,
} from '@/domain/vault/types';

export function buildCreateFolderDomain(
  domain: DecryptedVaultDomain,
  name: string,
  parentId?: string
): { nextDomain: DecryptedVaultDomain; newFolder: VaultFolder } {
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

  return { nextDomain, newFolder };
}

export function buildUpdateFolderDomain(
  domain: DecryptedVaultDomain,
  folderId: string,
  updates: Partial<VaultFolder>
): { nextDomain: DecryptedVaultDomain; updatedFolder: VaultFolder } {
  const index = domain.folders.findIndex((f) => f.id === folderId);
  if (index === -1) {
    throw new ValidationError(`Folder with id ${folderId} not found`);
  }

  const existing = domain.folders[index]!;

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

  return { nextDomain, updatedFolder };
}

export function buildDeleteFolderDomain(
  domain: DecryptedVaultDomain,
  folderId: string,
  deleteItemsOption: 'move_to_root' | 'delete_all' = 'move_to_root'
): DecryptedVaultDomain {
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
    nextItems = domain.items.map((i) => {
      if (i.folderId && descendantIds.has(i.folderId)) {
        const { folderId: _, ...rest } = i;
        return { ...rest, updatedAt: now } as VaultItemEnvelope;
      }
      return i;
    });
  }

  const nextFolders = domain.folders.filter((f) => !descendantIds.has(f.id));

  return {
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
}
