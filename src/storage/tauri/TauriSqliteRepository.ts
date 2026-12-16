import Database from '@tauri-apps/plugin-sql';
import type { VaultRepository, EncryptedAttachmentRecord } from '@/storage/ports/VaultRepository';
import type { EncryptedVaultContainer } from '@/security/crypto/types';
import { validateEncryptedContainer } from '@/security/serialization/vaultSerializer';

export interface TauriSqlExecutor {
  execute(query: string, bindValues?: unknown[]): Promise<unknown>;
  select<T>(query: string, bindValues?: unknown[]): Promise<T>;
}

/**
 * Tauri v2 Desktop SQLite repository backed by `tauri-plugin-sql`.
 */
export class TauriSqliteRepository implements VaultRepository {
  private readonly recordId = 'primary_vault';
  private dbPromise: Promise<TauriSqlExecutor> | null = null;
  private injectedDb: TauriSqlExecutor | null;

  constructor(executor?: TauriSqlExecutor) {
    this.injectedDb = executor ?? null;
  }

  private async getDb(): Promise<TauriSqlExecutor> {
    if (this.injectedDb) return this.injectedDb;
    if (!this.dbPromise) {
      this.dbPromise = Database.load('sqlite:aegisvault.db');
    }
    return this.dbPromise;
  }

  async create(container: EncryptedVaultContainer): Promise<void> {
    validateEncryptedContainer(container);
    const db = await this.getDb();
    await db.execute(
      `INSERT OR REPLACE INTO vault_metadata (id, format_version, container_json, updated_at)
       VALUES ($1, $2, $3, $4)`,
      [this.recordId, container.formatVersion, JSON.stringify(container), Date.now()]
    );
  }

  async read(): Promise<EncryptedVaultContainer | null> {
    const db = await this.getDb();
    const rows = await db.select<Array<{ container_json: string }>>(
      `SELECT container_json FROM vault_metadata WHERE id = $1 LIMIT 1`,
      [this.recordId]
    );
    const row = rows[0];
    if (!row?.container_json) return null;
    return validateEncryptedContainer(JSON.parse(row.container_json));
  }

  async replaceAtomically(next: EncryptedVaultContainer): Promise<void> {
    validateEncryptedContainer(next);
    const db = await this.getDb();
    await db.execute(
      `INSERT OR REPLACE INTO vault_metadata (id, format_version, container_json, updated_at)
       VALUES ($1, $2, $3, $4)`,
      [this.recordId, next.formatVersion, JSON.stringify(next), Date.now()]
    );
  }

  async delete(): Promise<void> {
    const db = await this.getDb();
    await db.execute(`DELETE FROM vault_metadata WHERE id = $1`, [this.recordId]);
    await db.execute(`DELETE FROM encrypted_attachments`);
  }

  async exists(): Promise<boolean> {
    const db = await this.getDb();
    const rows = await db.select<Array<{ id: string }>>(
      `SELECT id FROM vault_metadata WHERE id = $1 LIMIT 1`,
      [this.recordId]
    );
    return rows.length > 0;
  }

  async saveAttachment(record: EncryptedAttachmentRecord): Promise<void> {
    const db = await this.getDb();
    await db.execute(
      `INSERT OR REPLACE INTO encrypted_attachments (id, nonce, ciphertext, size_bytes, checksum_sha256, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        record.id,
        record.nonce,
        record.ciphertext,
        record.sizeBytes,
        record.checksumSha256,
        record.updatedAt,
      ]
    );
  }

  async readAttachment(id: string): Promise<EncryptedAttachmentRecord | null> {
    const db = await this.getDb();
    const rows = await db.select<
      Array<{
        id: string;
        nonce: string;
        ciphertext: string;
        size_bytes: number;
        checksum_sha256: string;
        updated_at: number;
      }>
    >(
      `SELECT id, nonce, ciphertext, size_bytes, checksum_sha256, updated_at
       FROM encrypted_attachments WHERE id = $1 LIMIT 1`,
      [id]
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      nonce: r.nonce,
      ciphertext: r.ciphertext,
      sizeBytes: r.size_bytes,
      checksumSha256: r.checksum_sha256,
      updatedAt: r.updated_at,
    };
  }

  async deleteAttachment(id: string): Promise<void> {
    const db = await this.getDb();
    await db.execute(`DELETE FROM encrypted_attachments WHERE id = $1`, [id]);
  }

  async listAttachmentIds(): Promise<string[]> {
    const db = await this.getDb();
    const rows = await db.select<Array<{ id: string }>>(
      `SELECT id FROM encrypted_attachments`
    );
    return rows.map((r) => r.id);
  }
}
