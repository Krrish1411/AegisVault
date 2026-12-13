import { describe, it, expect, beforeEach } from 'vitest';
import {
  setupQuickPin,
  hasQuickPin,
  unwrapWithQuickPin,
  clearQuickPin,
  getQuickPinRemainingAttempts,
} from './deviceAuth';
import { cryptoProvider } from './SodiumCryptoProvider';

describe('deviceAuth Quick PIN Engine', () => {
  beforeEach(() => {
    clearQuickPin();
    localStorage.clear();
  });

  it('should reject short (<6) or trivial sequential/repeated PINs', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);

    await expect(setupQuickPin('1234', vaultKey)).rejects.toThrow(/6 and 12 digits/);
    await expect(setupQuickPin('000000', vaultKey)).rejects.toThrow(/less predictable/);
    await expect(setupQuickPin('123456', vaultKey)).rejects.toThrow(/less predictable/);
    await expect(setupQuickPin('654321', vaultKey)).rejects.toThrow(/less predictable/);
  });

  it('should configure Argon2id Quick PIN and unwrap vault key correctly', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);
    const pin = '987412';

    expect(hasQuickPin()).toBe(false);

    await setupQuickPin(pin, vaultKey);
    expect(hasQuickPin()).toBe(true);
    expect(getQuickPinRemainingAttempts()).toBe(3);

    const unwrapped = await unwrapWithQuickPin(pin);
    expect(unwrapped).toEqual(vaultKey);
    expect(getQuickPinRemainingAttempts()).toBe(3);
  });

  it('should reject tampered Quick PIN metadata via AAD verification', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);
    const pin = '987412';

    await setupQuickPin(pin, vaultKey);
    const stored = JSON.parse(localStorage.getItem('aegisvault_quick_pin_v1')!);
    stored.createdAt = '1999-01-01T00:00:00.000Z';
    localStorage.setItem('aegisvault_quick_pin_v1', JSON.stringify(stored));

    await expect(unwrapWithQuickPin(pin)).rejects.toThrow();
  });

  it('should reject incorrect PIN and decrement remaining attempts', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);
    const pin = '849273';

    await setupQuickPin(pin, vaultKey);

    await expect(unwrapWithQuickPin('000000')).rejects.toThrow('2 attempts remaining');
    expect(getQuickPinRemainingAttempts()).toBe(2);

    await expect(unwrapWithQuickPin('000000')).rejects.toThrow('1 attempt remaining');
    expect(getQuickPinRemainingAttempts()).toBe(1);

    await expect(unwrapWithQuickPin('000000')).rejects.toThrow('disabled');
    expect(hasQuickPin()).toBe(false);
  });

  it('should clear Quick PIN when requested', async () => {
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.randomBytes(32);
    await setupQuickPin('739152', vaultKey);
    expect(hasQuickPin()).toBe(true);

    clearQuickPin();
    expect(hasQuickPin()).toBe(false);
  });
});
