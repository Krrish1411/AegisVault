import { describe, expect, it } from 'vitest';
import { getOrStartLocalWait } from './localWaitClock';
import { calculateWaitPeriodStatus } from './emergencyAccessEngine';

const DAY = 24 * 3600 * 1000;

function memoryStore() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
}

describe('old grant files with a waiting period', () => {
  it('opens on a device with no vault once the days have passed', () => {
    const store = memoryStore();
    const start = Date.parse('2026-12-24T10:00:00Z');
    const first = getOrStartLocalWait('g1', start, store);
    expect(calculateWaitPeriodStatus(7, 'active', first, start).canUnlock).toBe(false);

    const later = getOrStartLocalWait('g1', start + 7 * DAY, store);
    expect(later).toBe(first);
    expect(calculateWaitPeriodStatus(7, 'active', later, start + 7 * DAY).canUnlock).toBe(true);
  });

  it('keeps a separate clock for each file', () => {
    const store = memoryStore();
    getOrStartLocalWait('g1', 0, store);
    expect(getOrStartLocalWait('g2', 5 * DAY, store)).toBe(new Date(5 * DAY).toISOString());
  });
});
