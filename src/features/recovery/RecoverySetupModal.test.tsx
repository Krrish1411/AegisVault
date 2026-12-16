import { describe, it, expect } from 'vitest';
import { pickRandomRecoveryIndices } from './recoveryChallenge';

describe('RecoverySetupModal random challenge indices', () => {
  it('picks 3 distinct sorted indices within 0..23', () => {
    const indices = pickRandomRecoveryIndices(24, 3);
    expect(indices).toHaveLength(3);
    expect(new Set(indices).size).toBe(3);
    for (const idx of indices) {
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(24);
    }
    expect(indices[0]).toBeLessThan(indices[1]!);
    expect(indices[1]).toBeLessThan(indices[2]!);
  });

  it('rotates randomly across repeated invocations rather than hardcoding 3, 12, 21', () => {
    const signatures = new Set<string>();
    for (let i = 0; i < 20; i++) {
      signatures.add(pickRandomRecoveryIndices(24, 3).join(','));
    }
    expect(signatures.size).toBeGreaterThan(3);
  });
});
