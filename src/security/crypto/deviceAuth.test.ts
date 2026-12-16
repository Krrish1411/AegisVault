import { describe, it, expect, beforeEach } from 'vitest';
import {
  setupQuickPin,
  hasQuickPin,
  unwrapWithQuickPin,
  clearQuickPin,
  purgeLegacyQuickPin,
  getQuickPinRemainingAttempts,
} from './deviceAuth';
import { cryptoProvider } from './SodiumCryptoProvider';

describe('deviceAuth Quick PIN Hardening', () => {
  beforeEach(() => {
    clearQuickPin();
    localStorage.clear();
  });

  it('purges legacy aegisvault_quick_pin_v1 from localStorage and returns false for hasQuickPin', () => {
    localStorage.setItem('aegisvault_quick_pin_v1', JSON.stringify({ version: 2, wrappedKey: 'abc' }));
    expect(hasQuickPin()).toBe(false);
    expect(localStorage.getItem('aegisvault_quick_pin_v1')).toBeNull();

    localStorage.setItem('aegisvault_quick_pin_v1', 'legacy');
    purgeLegacyQuickPin();
    expect(localStorage.getItem('aegisvault_quick_pin_v1')).toBeNull();
    expect(getQuickPinRemainingAttempts()).toBe(0);
  });

  it('rejects setupQuickPin and unwrapWithQuickPin with offline brute-force protection error', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);

    await expect(setupQuickPin('987412', vaultKey)).rejects.toThrow(/offline brute-force protection/i);
    expect(localStorage.getItem('aegisvault_quick_pin_v1')).toBeNull();

    await expect(unwrapWithQuickPin('987412')).rejects.toThrow(/offline brute-force protection/i);
  });
});
