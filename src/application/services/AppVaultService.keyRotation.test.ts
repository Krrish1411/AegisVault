import { describe, expect, it } from 'vitest';
import { AppVaultService } from './AppVaultService';
import type { EncryptedAttachmentRecord, VaultRepository } from '@/storage/ports/VaultRepository';
import type { EncryptedVaultContainer } from '@/security/crypto/types';
import { unlockEncryptedVault, unlockEncryptedVaultWithRecovery } from '@/security/crypto/vaultCrypto';
import { decryptAttachmentBlob } from '@/domain/attachments/attachmentEngine';
import { SodiumCryptoProvider } from '@/security/crypto/SodiumCryptoProvider';

class MemoryRepository implements VaultRepository {
  container: EncryptedVaultContainer | null = null;
  blobs = new Map<string, EncryptedAttachmentRecord>();
  failReplace = false;
  async create(c: EncryptedVaultContainer) { this.container = c; }
  async read() { return this.container; }
  async replaceAtomically(c: EncryptedVaultContainer) {
    if (this.failReplace) throw new Error('disk full');
    this.container = c;
  }
  async delete() { this.container = null; this.blobs.clear(); }
  async exists() { return this.container !== null; }
  async saveAttachment(r: EncryptedAttachmentRecord) { this.blobs.set(r.id, r); }
  async readAttachment(id: string) { return this.blobs.get(id) ?? null; }
  async deleteAttachment(id: string) { this.blobs.delete(id); }
}

const OLD = 'made-up old phrase for tests';
const NEW = 'made-up new phrase for tests';

async function setUp() {
  const repo = new MemoryRepository();
  const service = new AppVaultService(repo, new SodiumCryptoProvider());
  const { recoveryPhrase } = await service.createVault({ vaultName: 'Test', masterPassword: OLD });
  await service.addAttachment({
    filename: 'a.txt',
    mediaType: 'text/plain',
    data: new TextEncoder().encode('hello'),
  });
  return { repo, service, recoveryPhrase };
}

describe('changeMasterPasswordAndVaultKey', () => {
  it('makes a new key, new words and readable attachments', async () => {
    const { repo, service, recoveryPhrase: oldWords } = await setUp();
    const before = await unlockEncryptedVault(OLD, repo.container);
    const { recoveryPhrase } = await service.changeMasterPasswordAndVaultKey(NEW, OLD);
    const after = await unlockEncryptedVault(NEW, repo.container);

    expect(Array.from(after.vaultKey)).not.toEqual(Array.from(before.vaultKey));
    await expect(unlockEncryptedVault(OLD, repo.container)).rejects.toThrow();
    await expect(unlockEncryptedVaultWithRecovery(oldWords, repo.container)).rejects.toThrow();
    const viaWords = await unlockEncryptedVaultWithRecovery(recoveryPhrase, repo.container);
    expect(viaWords.domain.attachments).toHaveLength(1);

    const attId = after.domain.attachments[0]!.id;
    expect([...repo.blobs.keys()]).toEqual([attId]);
    const checkProvider = new SodiumCryptoProvider();
    await checkProvider.init();
    const data = await decryptAttachmentBlob(repo.blobs.get(attId)!, after.vaultKey, checkProvider);
    expect(new TextDecoder().decode(data)).toBe('hello');
  });

  it('leaves the old vault working when the write fails', async () => {
    const { repo, service } = await setUp();
    const blobsBefore = [...repo.blobs.keys()];
    repo.failReplace = true;
    await expect(service.changeMasterPasswordAndVaultKey(NEW, OLD)).rejects.toThrow('disk full');
    expect([...repo.blobs.keys()]).toEqual(blobsBefore);
    const again = await unlockEncryptedVault(OLD, repo.container);
    expect(again.domain.attachments).toHaveLength(1);
  });

  it('refuses a wrong current password', async () => {
    const { service } = await setUp();
    await expect(service.changeMasterPasswordAndVaultKey(NEW, 'wrong one')).rejects.toThrow();
  });

  it('createNewRecoveryPhrase swaps the words and keeps the password', async () => {
    const { repo, service, recoveryPhrase: oldWords } = await setUp();
    const words = await service.createNewRecoveryPhrase();
    await expect(unlockEncryptedVaultWithRecovery(oldWords, repo.container)).rejects.toThrow();
    expect((await unlockEncryptedVaultWithRecovery(words, repo.container)).domain.metadata.name).toBe('Test');
    expect((await unlockEncryptedVault(OLD, repo.container)).domain.metadata.name).toBe('Test');
  });
});
