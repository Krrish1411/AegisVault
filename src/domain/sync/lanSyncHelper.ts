import { computeBlobRevision, type SyncProvider, type SyncPullResult, type SyncPushResult } from './syncTypes';

export interface LanSyncQrEnvelope {
  readonly protocol: 'aegis-lan-sync-v1';
  readonly peerUrl: string;
  readonly revision: string;
  readonly createdAt: string;
}

export function createLanSyncQrPayload(peerUrl: string, revision: string): string {
  const envelope: LanSyncQrEnvelope = {
    protocol: 'aegis-lan-sync-v1',
    peerUrl,
    revision,
    createdAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope);
}

export function parseLanSyncQrPayload(raw: string): LanSyncQrEnvelope {
  const parsed = JSON.parse(raw) as Partial<LanSyncQrEnvelope>;
  if (parsed.protocol !== 'aegis-lan-sync-v1' || !parsed.peerUrl || !parsed.revision) {
    throw new Error('Invalid AegisVault LAN Sync QR payload');
  }
  return parsed as LanSyncQrEnvelope;
}

export class LanSyncProvider implements SyncProvider {
  readonly id = 'lan_qr' as const;
  private localStore: SyncPullResult | null = null;

  constructor(initialBlob?: SyncPullResult | null) {
    this.localStore = initialBlob ?? null;
  }

  async pullEncryptedBlob(): Promise<SyncPullResult | null> {
    return this.localStore;
  }

  async pushEncryptedBlob(containerJson: string): Promise<SyncPushResult> {
    const revision = await computeBlobRevision(containerJson);
    this.localStore = {
      containerJson,
      revision,
      updatedAt: new Date().toISOString(),
    };
    return { revision };
  }
}
