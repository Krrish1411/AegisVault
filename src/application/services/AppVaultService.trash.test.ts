import { describe, expect, it } from 'vitest';
import { AppVaultService } from './AppVaultService';
import type { VaultRepository } from '@/storage/ports/VaultRepository';
import type { EncryptedVaultContainer } from '@/security/crypto/types';
import type { VaultItemEnvelope } from '@/domain/vault/types';
import { SodiumCryptoProvider } from '@/security/crypto/SodiumCryptoProvider';

class MemoryRepository implements VaultRepository {
  container: EncryptedVaultContainer | null = null;
  async create(c: EncryptedVaultContainer) { this.container = c; }
  async read() { return this.container; }
  async replaceAtomically(c: EncryptedVaultContainer) { this.container = c; }
  async delete() { this.container = null; }
  async exists() { return this.container !== null; }
  async saveAttachment() {}
  async readAttachment() { return null; }
  async deleteAttachment() {}
}

const PHRASE = 'made-up phrase for tests';
const login = (id: string, extra: Partial<VaultItemEnvelope> = {}): VaultItemEnvelope =>
  ({
    id,
    type: 'login',
    title: id,
    payload: { username: 'someone', password: 'Fake-1' },
    tags: [],
    favorite: false,
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  }) as VaultItemEnvelope;

describe('bin in the vault', () => {
  it('survives a lock, restores, and empties old items on unlock', async () => {
    const service = new AppVaultService(new MemoryRepository(), new SodiumCryptoProvider());
    await service.createVault({ vaultName: 'Test', masterPassword: PHRASE });
    const longAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    await service.saveItemsBulk([
      login('keep'),
      login('recent'),
      login('old', { archived: true, deletedAt: longAgo }),
    ]);
    await service.moveItemToTrash('recent');
    await service.lockVault();
    await service.unlockVault({ masterPassword: PHRASE });
    await new Promise((resolve) => setTimeout(resolve, 200));

    const ids = () => service.getDecryptedVault()?.items.map((i) => i.id).sort();
    expect(ids()).toEqual(['keep', 'recent']);

    await service.restoreItemFromTrash('recent');
    const restored = service.getDecryptedVault()?.items.find((i) => i.id === 'recent');
    expect(restored?.archived).toBe(false);
    expect(restored?.deletedAt).toBeUndefined();
  });
});
