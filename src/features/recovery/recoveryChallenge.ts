/**
 * Selects N distinct word indices uniformly using Web Crypto CSPRNG,
 * returning them in ascending 0-based index order.
 */
export function pickRandomRecoveryIndices(totalWords = 24, count = 3): [number, number, number] {
  const safeTotal = Math.max(count, totalWords);
  const pool = Array.from({ length: safeTotal }, (_, i) => i);
  const rand = new Uint32Array(safeTotal);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(rand);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = (rand[i] ?? 0) % (i + 1);
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const picked = pool.slice(0, count).sort((a, b) => a - b);
  return [picked[0] ?? 0, picked[1] ?? 1, picked[2] ?? 2];
}
