import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AppVaultService } from './AppVaultService';
import { DexieVaultRepository } from '@/storage/indexeddb/DexieVaultRepository';
import type { VaultItemEnvelope } from '@/domain/vault/types';

describe('AppVaultService.saveItemsBulk', () => {
  let repository: DexieVaultRepository;
  let service: AppVaultService;

  beforeEach(async () => {
    repository = new DexieVaultRepository();
    await repository.delete();
    service = new AppVaultService(repository);
  });

  it('persists 200 login items with exactly 1 replaceAtomically call', async () => {
    await service.createVault({
      vaultName: 'Bulk Test Vault',
      masterPassword: 'BulkTestPassword123!',
    });

    const spy = vi.spyOn(repository, 'replaceAtomically');
    const now = new Date().toISOString();
    const items: VaultItemEnvelope[] = Array.from({ length: 200 }, (_, i) => ({
      id: `bulk-item-${i}`,
      type: 'login',
      title: `Account ${i}`,
      favorite: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
      payload: {
        username: `user${i}@example.com`,
        password: `SecretPass!${i}`,
        urls: [`https://site${i}.example.com`],
      },
    }));

    const savedCount = await service.saveItemsBulk(items);
    expect(savedCount).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);

    await service.lockVault(false);
    await service.unlockVault({ masterPassword: 'BulkTestPassword123!' });
    const unlocked = service.getDecryptedVault();
    expect(unlocked?.items.length).toBe(200);
  });
});
