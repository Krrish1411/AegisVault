import type { AppVaultService } from '@/application/services/AppVaultService';
import type { SyncProvider, SyncProviderId } from './syncTypes';

const SYNC_META_KEY = 'aegisvault_sync_meta_v1';

export interface SyncMetadata {
  readonly providerId: SyncProviderId;
  readonly lastSyncedAt: string;
  readonly lastRevision: string;
}

export function getSyncMetadata(): SyncMetadata | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    return raw ? (JSON.parse(raw) as SyncMetadata) : null;
  } catch {
    return null;
  }
}

export function saveSyncMetadata(meta: SyncMetadata): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
}

export interface ZeroKnowledgeSyncResult {
  readonly pulledAndMerged: boolean;
  readonly revision: string;
  readonly syncedAt: string;
}

/**
 * Pulls remote encrypted `.aegisvault` container, merges locally in RAM if changed,
 * and pushes the updated encrypted container back to the BYO Sync provider.
 */
export async function performZeroKnowledgeSync(
  provider: SyncProvider,
  syncPassphrase: string,
  vaultService: AppVaultService
): Promise<ZeroKnowledgeSyncResult> {
  const prevMeta = getSyncMetadata();
  let pulledAndMerged = false;

  const remote = await provider.pullEncryptedBlob();
  if (remote && remote.revision !== prevMeta?.lastRevision) {
    await vaultService.importVault(remote.containerJson, syncPassphrase, 'merge');
    pulledAndMerged = true;
  }

  const nextEncryptedJson = await vaultService.exportVault(syncPassphrase);
  const { revision } = await provider.pushEncryptedBlob(nextEncryptedJson, remote?.revision);
  const syncedAt = new Date().toISOString();

  saveSyncMetadata({
    providerId: provider.id,
    lastSyncedAt: syncedAt,
    lastRevision: revision,
  });

  return {
    pulledAndMerged,
    revision,
    syncedAt,
  };
}
