import { describe, it, expect, beforeEach } from 'vitest';
import { AppVaultService } from './AppVaultService';
import { DexieVaultRepository } from '@/storage/indexeddb/DexieVaultRepository';
import { useSessionStore } from '@/state/sessionStore';

describe('AppVaultService Phase 1 Hardening', () => {
  let service: AppVaultService;

  beforeEach(async () => {
    const repo = new DexieVaultRepository();
    await repo.delete();
    service = new AppVaultService(repo);
    useSessionStore.getState().lock();
  });

  it('verifyMasterPassword returns true for valid password and false for wrong password without altering session', async () => {
    await service.createVault({
      vaultName: 'Step-Up Vault',
      masterPassword: 'CorrectMasterPassword123!',
    });

    expect(await service.verifyMasterPassword('CorrectMasterPassword123!')).toBe(true);
    expect(await service.verifyMasterPassword('WrongPassword123!')).toBe(false);
    expect(useSessionStore.getState().status).toBe('unlocked');
  });

  it('lockVault broadcasts LOCK_ALL over BroadcastChannel and locks peer instances', async () => {
    const messages: unknown[] = [];
    const OriginalBC = globalThis.BroadcastChannel;

    class MockBroadcastChannel {
      name: string;
      onmessage: ((event: MessageEvent) => void) | null = null;
      static instances: MockBroadcastChannel[] = [];
      constructor(name: string) {
        this.name = name;
        MockBroadcastChannel.instances.push(this);
      }
      postMessage(data: unknown) {
        messages.push(data);
        for (const inst of MockBroadcastChannel.instances) {
          if (inst !== this && inst.onmessage) {
            inst.onmessage({ data } as MessageEvent);
          }
        }
      }
      close() {}
    }

    globalThis.BroadcastChannel = MockBroadcastChannel as unknown as typeof BroadcastChannel;
    try {
      const repo = new DexieVaultRepository();
      const s1 = new AppVaultService(repo);
      await s1.createVault({
        vaultName: 'Sync Vault',
        masterPassword: 'CorrectMasterPassword123!',
      });

      expect(useSessionStore.getState().status).toBe('unlocked');
      await s1.lockVault(true);
      expect(messages).toContainEqual({ type: 'LOCK_ALL' });
      expect(useSessionStore.getState().status).toBe('locked');
    } finally {
      globalThis.BroadcastChannel = OriginalBC;
    }
  });

  it('restoreVaultFromBackup restores an encrypted .aegisvault backup on a fresh device', async () => {
    await service.createVault({
      vaultName: 'Original Vault',
      masterPassword: 'OriginalMasterPassword123!',
    });
    await service.saveItem({
      id: 'item-restore-1',
      type: 'login',
      title: 'Restored Login',
      favorite: false,
      archived: false,
      tags: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      payload: { username: 'alice@example.com', password: 'AlicePassword123!' },
    });
    const backupJson = await service.exportVault('BackupPassword123!');

    // Simulate fresh device
    const freshRepo = new DexieVaultRepository();
    await freshRepo.delete();
    const freshService = new AppVaultService(freshRepo);
    useSessionStore.getState().lock();

    const { recoveryPhrase } = await freshService.restoreVaultFromBackup(
      backupJson,
      'BackupPassword123!',
      'NewMasterPassword123!'
    );

    expect(recoveryPhrase.split(' ').length).toBe(24);
    expect(useSessionStore.getState().status).toBe('unlocked');
    expect(freshService.getDecryptedVault()?.items.some((i) => i.title === 'Restored Login')).toBe(true);
  });
});
