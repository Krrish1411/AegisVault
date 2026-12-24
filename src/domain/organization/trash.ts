import type { VaultItemEnvelope } from '@/domain/vault/types';

export const TRASH_KEEP_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isInTrash(item: VaultItemEnvelope): boolean {
  return typeof item.deletedAt === 'string' && item.deletedAt.length > 0;
}

/** `archived` stays true as well, so every list, export and autofill index already leaves it out. */
export function toTrash(item: VaultItemEnvelope, now: string): VaultItemEnvelope {
  return { ...item, archived: true, deletedAt: now, updatedAt: now };
}

export function fromTrash(item: VaultItemEnvelope, now: string): VaultItemEnvelope {
  const { deletedAt: _deletedAt, ...rest } = item;
  return { ...rest, archived: false, updatedAt: now };
}

export function trashDaysLeft(item: VaultItemEnvelope, nowMs: number = Date.now()): number {
  const deletedMs = Date.parse(item.deletedAt ?? '');
  if (Number.isNaN(deletedMs)) return TRASH_KEEP_DAYS;
  return Math.max(0, Math.ceil((deletedMs + TRASH_KEEP_DAYS * DAY_MS - nowMs) / DAY_MS));
}

export function expiredTrashIds(items: readonly VaultItemEnvelope[], nowMs: number = Date.now()): string[] {
  return items
    .filter((i) => isInTrash(i) && !Number.isNaN(Date.parse(i.deletedAt!)) && trashDaysLeft(i, nowMs) === 0)
    .map((i) => i.id);
}
