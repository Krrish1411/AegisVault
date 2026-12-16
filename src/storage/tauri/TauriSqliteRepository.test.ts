import { describe, it, expect, beforeEach } from 'vitest';
import { TauriSqliteRepository, type TauriSqlExecutor } from './TauriSqliteRepository';
import type { EncryptedVaultContainer } from '@/security/crypto/types';

function createMockSqlExecutor(): TauriSqlExecutor {
  const vaultMap = new Map<string, { format_version: number; container_json: string; updated_at: number }>();
  const attMap = new Map<
    string,
    {
      id: string;
      nonce: string;
      ciphertext: string;
      size_bytes: number;
      checksum_sha256: string;
      updated_at: number;
    }
  >();

  return {
    async execute(query: string, bindValues: unknown[] = []) {
      if (query.includes('INSERT OR REPLACE INTO vault_metadata')) {
        const [id, format_version, container_json, updated_at] = bindValues as [
          string,
          number,
          string,
          number,
        ];
        vaultMap.set(id, { format_version, container_json, updated_at });
      } else if (query.includes('DELETE FROM vault_metadata')) {
        vaultMap.delete(bindValues[0] as string);
      } else if (query.includes('DELETE FROM encrypted_attachments WHERE id')) {
        attMap.delete(bindValues[0] as string);
      } else if (query.includes('DELETE FROM encrypted_attachments')) {
        attMap.clear();
      } else if (query.includes('INSERT OR REPLACE INTO encrypted_attachments')) {
        const [id, nonce, ciphertext, size_bytes, checksum_sha256, updated_at] = bindValues as [
          string,
          string,
          string,
          number,
          string,
          number,
        ];
        attMap.set(id, { id, nonce, ciphertext, size_bytes, checksum_sha256, updated_at });
      }
      return { rowsAffected: 1 };
    },
    async select<T>(query: string, bindValues: unknown[] = []): Promise<T> {
      if (query.includes('FROM vault_metadata')) {
        const row = vaultMap.get(bindValues[0] as string);
        if (!row) return [] as unknown as T;
        if (query.includes('SELECT id')) {
          return [{ id: bindValues[0] }] as unknown as T;
        }
        return [{ container_json: row.container_json }] as unknown as T;
      }
      if (query.includes('FROM encrypted_attachments WHERE id')) {
        const row = attMap.get(bindValues[0] as string);
        return (row ? [row] : []) as unknown as T;
      }
      if (query.includes('SELECT id FROM encrypted_attachments')) {
        return Array.from(attMap.keys()).map((id) => ({ id })) as unknown as T;
      }
      return [] as unknown as T;
    },
  };
}

describe('TauriSqliteRepository', () => {
  let repo: TauriSqliteRepository;

  const sampleContainer: EncryptedVaultContainer = {
    formatVersion: 2,
    cryptoProfile: 'aegis-v1',
    kdf: {
      algorithm: 'argon2id',
      salt: 'c2FsdDEyMzQ1Njc4OTAxMjM0NTY=',
      memoryCost: 67108864,
      timeCost: 3,
      parallelism: 1,
    },
    keyWrap: {
      scheme: 'xchacha20poly1305-ietf',
      nonce: 'bm9uY2UxMjM0NTY3ODkwMTIzNDU2',
      wrappedVaultKey: 'd3JhcHBlZEtleQ==',
    },
    payload: {
      nonce: 'cGF5bG9hZE5vbmNlMTIzNDU2Nzg5MDEy',
      ciphertext: 'ZW5jcnlwdGVkUGF5bG9hZA==',
    },
  };

  beforeEach(() => {
    repo = new TauriSqliteRepository(createMockSqlExecutor());
  });

  it('creates, reads, replaces, checks existence, and deletes vault containers', async () => {
    expect(await repo.exists()).toBe(false);
    expect(await repo.read()).toBeNull();

    await repo.create(sampleContainer);
    expect(await repo.exists()).toBe(true);
    const loaded = await repo.read();
    expect(loaded?.cryptoProfile).toBe('aegis-v1');

    const updated: EncryptedVaultContainer = {
      ...sampleContainer,
      payload: { ...sampleContainer.payload, ciphertext: 'bmV3Q2lwaGVydGV4dA==' },
    };
    await repo.replaceAtomically(updated);
    expect((await repo.read())?.payload.ciphertext).toBe('bmV3Q2lwaGVydGV4dA==');

    await repo.delete();
    expect(await repo.exists()).toBe(false);
  });

  it('performs encrypted attachment CRUD operations', async () => {
    await repo.saveAttachment({
      id: 'att-tauri-1',
      nonce: 'bm9uY2U=',
      ciphertext: 'Y2lwaGVydGV4dA==',
      sizeBytes: 512,
      checksumSha256: 'b'.repeat(64),
      updatedAt: 123456,
    });

    expect(await repo.listAttachmentIds()).toEqual(['att-tauri-1']);
    const att = await repo.readAttachment('att-tauri-1');
    expect(att?.sizeBytes).toBe(512);

    await repo.deleteAttachment('att-tauri-1');
    expect(await repo.readAttachment('att-tauri-1')).toBeNull();
  });
});
