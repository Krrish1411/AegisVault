/**
 * Older grant files can carry a waiting period. The contact's device has no request stored by the
 * owner, so the wait starts when the file is first opened there. It relies on that device's clock:
 * it is a reminder, not a lock. Only the grant id and a date are kept, never the file or the secret.
 */
const PREFIX = 'aegisvault_emergency_first_opened_';

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): KeyValueStore | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function getOrStartLocalWait(
  grantId: string,
  nowMs: number = Date.now(),
  store: KeyValueStore | null = defaultStore()
): string {
  const now = new Date(nowMs).toISOString();
  if (!store) return now;
  try {
    const saved = store.getItem(PREFIX + grantId);
    if (saved && !Number.isNaN(Date.parse(saved)) && Date.parse(saved) <= nowMs) return saved;
    store.setItem(PREFIX + grantId, now);
  } catch {
    // Blocked storage: the wait restarts next time, and the text on screen says who to ask
  }
  return now;
}
