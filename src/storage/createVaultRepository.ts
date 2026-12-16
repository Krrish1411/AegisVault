import type { VaultRepository, EncryptedAttachmentRecord } from './ports/VaultRepository';
import type { EncryptedVaultContainer } from '@/security/crypto/types';
import { sqliteVaultRepository } from './sqlite/SqliteVaultRepository';

class LazyTauriVaultRepository implements VaultRepository {
  private instancePromise: Promise<VaultRepository> | null = null;

  private async getRepo(): Promise<VaultRepository> {
    if (!this.instancePromise) {
      this.instancePromise = import('./tauri/TauriSqliteRepository')
        .then((mod) => new mod.TauriSqliteRepository())
        .catch(() => sqliteVaultRepository);
    }
    return this.instancePromise;
  }

  async create(container: EncryptedVaultContainer): Promise<void> {
    return (await this.getRepo()).create(container);
  }

  async read(): Promise<EncryptedVaultContainer | null> {
    return (await this.getRepo()).read();
  }

  async replaceAtomically(next: EncryptedVaultContainer): Promise<void> {
    return (await this.getRepo()).replaceAtomically(next);
  }

  async delete(): Promise<void> {
    return (await this.getRepo()).delete();
  }

  async exists(): Promise<boolean> {
    return (await this.getRepo()).exists();
  }

  async saveAttachment(record: EncryptedAttachmentRecord): Promise<void> {
    const repo = await this.getRepo();
    await repo.saveAttachment?.(record);
  }

  async readAttachment(id: string): Promise<EncryptedAttachmentRecord | null> {
    const repo = await this.getRepo();
    return repo.readAttachment ? repo.readAttachment(id) : null;
  }

  async deleteAttachment(id: string): Promise<void> {
    const repo = await this.getRepo();
    await repo.deleteAttachment?.(id);
  }

  async listAttachmentIds(): Promise<string[]> {
    const repo = await this.getRepo();
    return repo.listAttachmentIds ? repo.listAttachmentIds() : [];
  }
}

export function createDefaultVaultRepository(): VaultRepository {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    return new LazyTauriVaultRepository();
  }
  return sqliteVaultRepository;
}
