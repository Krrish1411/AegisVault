import { describe, expect, it } from 'vitest';
import { expiredTrashIds, fromTrash, isInTrash, toTrash, trashDaysLeft } from './trash';
import { InMemorySearchIndex } from './searchIndex';
import type { DecryptedVaultDomain, VaultItemEnvelope } from '@/domain/vault/types';

const DAY = 24 * 60 * 60 * 1000;
const start = Date.parse('2026-12-01T00:00:00.000Z');
const item = {
  id: 'a',
  type: 'login',
  title: 'Made up',
  payload: { password: 'Fake-1' },
  tags: [],
  favorite: false,
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as unknown as VaultItemEnvelope;

describe('bin', () => {
  const deleted = toTrash(item, new Date(start).toISOString());

  it('hides an item and brings it back unchanged', () => {
    expect(isInTrash(deleted)).toBe(true);
    expect(deleted.archived).toBe(true);
    const back = fromTrash(deleted, new Date(start + DAY).toISOString());
    expect(back).toEqual({ ...item, updatedAt: new Date(start + DAY).toISOString() });
    expect('deletedAt' in back).toBe(false);
  });

  it('counts the days and removes only what is past 30 days', () => {
    expect(trashDaysLeft(deleted, start)).toBe(30);
    expect(expiredTrashIds([deleted, item], start + 29 * DAY)).toEqual([]);
    expect(expiredTrashIds([deleted, item], start + 30 * DAY)).toEqual(['a']);
  });

  it('never removes an item whose date cannot be read', () => {
    expect(expiredTrashIds([{ ...deleted, deletedAt: 'nonsense' }], start + 90 * DAY)).toEqual([]);
  });

  it('keeps binned items out of the list and out of the archive', () => {
    const index = new InMemorySearchIndex();
    index.buildIndex({ items: [deleted], folders: [] } as unknown as DecryptedVaultDomain);
    expect(index.search({})).toEqual([]);
    expect(index.search({ archivedOnly: true })).toEqual([]);
  });
});
