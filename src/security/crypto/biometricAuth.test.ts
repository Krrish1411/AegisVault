import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  setupBiometricUnlock,
  unlockWithBiometric,
  hasBiometricUnlock,
  clearBiometricUnlock,
  isBiometricSupportedOnDevice,
} from './biometricAuth';
import { cryptoProvider } from './SodiumCryptoProvider';
import { aegisBiometricClient } from '@/lib/native/biometrics';

describe('biometricAuth Hardware-Backed Biometrics Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    clearBiometricUnlock();
    vi.restoreAllMocks();
  });

  it('fails closed on web environments without hardware Keystore support', async () => {
    const supported = await isBiometricSupportedOnDevice();
    expect(supported).toBe(false);

    const unwrapRes = await aegisBiometricClient.unwrapSecretWithBiometric();
    expect(unwrapRes.success).toBe(false);
  });

  it('purges legacy insecure localStorage key material on check', () => {
    localStorage.setItem('aegisvault_biometric_v1', '{"nonce":"a","wrappedKey":"b"}');
    localStorage.setItem('aegisvault_biometric_key_v1', 'RAW_SECRET_KEY');

    expect(hasBiometricUnlock()).toBe(false);
    expect(localStorage.getItem('aegisvault_biometric_v1')).toBeNull();
    expect(localStorage.getItem('aegisvault_biometric_key_v1')).toBeNull();
  });

  it('sets up and unwraps vault key via native CryptoObject bridge without storing key material in localStorage', async () => {
    await cryptoProvider.init();
    const originalVaultKey = cryptoProvider.randomBytes(32);
    const keyB64 = cryptoProvider.toBase64(originalVaultKey);

    vi.spyOn(aegisBiometricClient, 'checkBiometricAvailability').mockResolvedValue({
      available: true,
      reason: 'AVAILABLE',
      biometryType: 'biometric',
    });
    vi.spyOn(aegisBiometricClient, 'wrapSecretWithBiometric').mockResolvedValue({ success: true });
    vi.spyOn(aegisBiometricClient, 'unwrapSecretWithBiometric').mockResolvedValue({
      success: true,
      secretBase64: keyB64,
    });

    await setupBiometricUnlock(originalVaultKey);
    expect(hasBiometricUnlock()).toBe(true);
    // Ensure no raw or wrapped key material exists anywhere in localStorage
    expect(localStorage.getItem('aegisvault_biometric_v1')).toBeNull();
    expect(localStorage.getItem('aegisvault_biometric_key_v1')).toBeNull();
    expect(localStorage.getItem('aegisvault_biometric_enabled_v2')).toBe('1');

    const unwrappedKey = await unlockWithBiometric();
    expect(unwrappedKey).toEqual(originalVaultKey);
  });

  it('rejects unlock and clears state if biometrics were invalidated', async () => {
    await cryptoProvider.init();
    const originalVaultKey = cryptoProvider.randomBytes(32);

    vi.spyOn(aegisBiometricClient, 'checkBiometricAvailability').mockResolvedValue({
      available: true,
      reason: 'AVAILABLE',
      biometryType: 'biometric',
    });
    vi.spyOn(aegisBiometricClient, 'wrapSecretWithBiometric').mockResolvedValue({ success: true });
    vi.spyOn(aegisBiometricClient, 'unwrapSecretWithBiometric').mockResolvedValue({
      success: false,
      invalidated: true,
      error: 'Device biometrics changed.',
    });

    await setupBiometricUnlock(originalVaultKey);
    expect(hasBiometricUnlock()).toBe(true);

    await expect(unlockWithBiometric()).rejects.toThrow('Device biometrics changed.');
    expect(hasBiometricUnlock()).toBe(false);
  });
});
