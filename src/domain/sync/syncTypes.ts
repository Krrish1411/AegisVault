export type SyncProviderId = 'webdav' | 'gdrive_appdata' | 'lan_qr';

export interface SyncPullResult {
  readonly containerJson: string;
  readonly revision: string;
  readonly updatedAt: string;
}

export interface SyncPushResult {
  readonly revision: string;
}

/**
 * Zero-Knowledge BYO Sync Provider.
 * Providers ONLY ever transmit already-encrypted `.aegisvault` JSON blobs + SHA-256 revisions.
 */
export interface SyncProvider {
  readonly id: SyncProviderId;
  pullEncryptedBlob(): Promise<SyncPullResult | null>;
  pushEncryptedBlob(containerJson: string, expectedRevision?: string): Promise<SyncPushResult>;
}

export async function computeBlobRevision(containerJson: string): Promise<string> {
  const bytes = new TextEncoder().encode(containerJson);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
