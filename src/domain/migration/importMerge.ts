import type { VaultFolder, VaultItemEnvelope } from '@/domain/vault/types';

export interface PreparedImport {
  readonly items: VaultItemEnvelope[];
  readonly newFolders: VaultFolder[];
  readonly duplicateCount: number;
}

function siteKey(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  const trimmed = rawUrl.trim().toLowerCase();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.host.replace(/^www\./, '');
  } catch {
    return trimmed;
  }
}

/** Two items count as exact copies only when type, site, username and secret all match. */
function copyKey(item: VaultItemEnvelope): string {
  const p = (item.payload ?? {}) as Record<string, unknown>;
  const firstUrl = Array.isArray(p.urls) ? p.urls[0] : p.url;
  if (item.type === 'login') {
    return JSON.stringify([
      item.type,
      siteKey(firstUrl) || item.title.trim().toLowerCase(),
      String(p.username ?? '').trim().toLowerCase(),
      String(p.password ?? ''),
    ]);
  }
  return JSON.stringify([item.type, item.title.trim().toLowerCase(), p]);
}

/**
 * Prepares parsed records for one atomic save: finds exact copies (in the vault and inside the file)
 * and reuses a folder that already has the same name.
 */
export function prepareImport(
  existingItems: readonly VaultItemEnvelope[],
  existingFolders: readonly VaultFolder[],
  parsed: { readonly items: readonly VaultItemEnvelope[]; readonly folders: readonly VaultFolder[] },
  skipDuplicates: boolean
): PreparedImport {
  const folderIdByName = new Map(existingFolders.map((f) => [f.name.trim().toLowerCase(), f.id]));
  const folderIdMap = new Map<string, string>();
  const newFolderById = new Map<string, VaultFolder>();
  for (const folder of parsed.folders) {
    const nameKey = folder.name.trim().toLowerCase();
    const existingId = folderIdByName.get(nameKey);
    if (existingId) {
      folderIdMap.set(folder.id, existingId);
    } else {
      folderIdByName.set(nameKey, folder.id);
      folderIdMap.set(folder.id, folder.id);
      newFolderById.set(folder.id, folder);
    }
  }

  const seen = new Set(existingItems.filter((i) => !i.archived).map(copyKey));
  const items: VaultItemEnvelope[] = [];
  const usedFolderIds = new Set<string>();
  let duplicateCount = 0;

  for (const item of parsed.items) {
    const key = copyKey(item);
    if (seen.has(key)) {
      duplicateCount++;
      if (skipDuplicates) continue;
    }
    seen.add(key);
    const { folderId, ...rest } = item;
    const mapped = folderId ? folderIdMap.get(folderId) : undefined;
    if (mapped) usedFolderIds.add(mapped);
    items.push(mapped ? { ...rest, folderId: mapped } : rest);
  }

  return {
    items,
    newFolders: [...newFolderById.values()].filter((f) => usedFolderIds.has(f.id)),
    duplicateCount,
  };
}
