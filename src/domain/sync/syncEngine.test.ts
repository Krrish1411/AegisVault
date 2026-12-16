import { describe, it, expect, beforeEach } from 'vitest';
import { networkGuard } from '@/lib/network/networkGuard';
import { AppVaultService } from '@/application/services/AppVaultService';
import { DexieVaultRepository } from '@/storage/indexeddb/DexieVaultRepository';
import { LanSyncProvider } from './lanSyncHelper';
import { performZeroKnowledgeSync, getSyncMetadata } from './syncEngine';

describe('Zero-Knowledge BYO Sync Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    networkGuard.clearSyncAllowedDomains();
  });

  it('dynamically allowlists user sync domains only while sync is enabled', () => {
    expect(networkGuard.getSyncAllowedDomains()).toEqual([]);
    networkGuard.setSyncAllowedDomains(['cloud.example.com']);
    expect(networkGuard.getSyncAllowedDomains()).toEqual(['cloud.example.com']);
    networkGuard.clearSyncAllowedDomains();
    expect(networkGuard.getSyncAllowedDomains()).toEqual([]);
  });

  it('pulls remote encrypted blob, merges in RAM, and pushes only encrypted JSON', async () => {
    const repoA = new DexieVaultRepository();
    await repoA.delete();
    const serviceA = new AppVaultService(repoA);
    await serviceA.createVault({
      vaultName: 'Device A',
      masterPassword: 'MasterPassword123!',
    });
    await serviceA.saveItem({
      id: 'item-a',
      type: 'login',
      title: 'GitHub',
      favorite: false,
      archived: false,
      tags: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      payload: { username: 'alice', password: 'AliceSuperSecretPassword!' },
    });

    const provider = new LanSyncProvider();
    const syncPass = 'SyncPassphrase123!';

    const res1 = await performZeroKnowledgeSync(provider, syncPass, serviceA);
    expect(res1.pulledAndMerged).toBe(false);
    expect(res1.revision.length).toBe(64);

    // Ensure provider only holds encrypted ciphertext (zero plaintext)
    const pushed = await provider.pullEncryptedBlob();
    expect(pushed?.containerJson).not.toContain('AliceSuperSecretPassword!');
    expect(pushed?.containerJson).toContain('"format": "aegisvault-export"');

    expect(getSyncMetadata()?.providerId).toBe('lan_qr');
  });
});
