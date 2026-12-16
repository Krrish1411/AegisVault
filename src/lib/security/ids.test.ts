import { describe, it, expect } from 'vitest';
import { generateSecureId } from './ids';

describe('generateSecureId', () => {
  it('formats IDs with the given prefix', () => {
    const id = generateSecureId('vault');
    expect(id.startsWith('vault-')).toBe(true);
    expect(id.length).toBeGreaterThan('vault-'.length + 10);
  });

  it('generates unique IDs across many invocations', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) {
      ids.add(generateSecureId('item'));
    }
    expect(ids.size).toBe(200);
  });
});
