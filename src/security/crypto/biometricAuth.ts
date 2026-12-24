import { cryptoProvider } from './SodiumCryptoProvider';
import { AuthenticationFailedError } from '@/lib/errors/VaultError';
import { aegisBiometricClient, isNativeAndroid } from '@/lib/native/biometrics';
import { beginSystemDialog, endSystemDialog } from '@/lib/platform/systemDialogGuard';

const BIOMETRIC_ENABLED_FLAG_KEY = 'aegisvault_biometric_enabled_v2';
// Legacy insecure keys to purge from any existing device storage
const LEGACY_BIOMETRIC_STORAGE_KEY = 'aegisvault_biometric_v1';
const LEGACY_BIOMETRIC_KEY_STORAGE = 'aegisvault_biometric_key_v1';

function purgeLegacyLocalStorageBiometrics(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
  localStorage.removeItem(LEGACY_BIOMETRIC_KEY_STORAGE);
}

/**
 * Checks if hardware-backed biometric unlock is supported and enrolled on the device.
 */
export async function isBiometricSupportedOnDevice(): Promise<boolean> {
  purgeLegacyLocalStorageBiometrics();
  try {
    const res = await aegisBiometricClient.checkBiometricAvailability();
    return res.available;
  } catch {
    return false;
  }
}

/**
 * Checks if hardware-backed biometric unlock is currently enabled on this device.
 * Stores only a non-sensitive boolean indicator; actual wrapped key material lives in AndroidKeyStore.
 */
export function hasBiometricUnlock(): boolean {
  purgeLegacyLocalStorageBiometrics();
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(BIOMETRIC_ENABLED_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Sets up hardware-backed biometric unlock (AndroidKeyStore + BiometricPrompt.CryptoObject).
 * Never persists raw wrapping keys or wrapped vault keys in WebView localStorage.
 */
export async function setupBiometricUnlock(vaultKey: Uint8Array): Promise<void> {
  purgeLegacyLocalStorageBiometrics();

  const availability = await aegisBiometricClient.checkBiometricAvailability();
  if (!availability.available) {
    throw new AuthenticationFailedError(
      isNativeAndroid()
        ? 'Hardware biometrics (BIOMETRIC_STRONG) are not available or enrolled on this device.'
        : 'Biometric unlock is only supported on native Android with hardware Keystore protection.'
    );
  }

  await cryptoProvider.init();
  const secretBase64 = cryptoProvider.toBase64(vaultKey);

  beginSystemDialog(60_000);
  try {
    const wrapRes = await aegisBiometricClient.wrapSecretWithBiometric({
      secretBase64,
      title: 'Enable Biometric Unlock',
      subtitle: 'Verify fingerprint or face to seal vault key in Android Keystore',
      negativeButtonText: 'Cancel',
    });

    if (!wrapRes.success) {
      throw new AuthenticationFailedError(wrapRes.error || 'Biometric verification failed');
    }

    if (isNativeAndroid()) {
      try {
        await aegisBiometricClient.bindAutofillAuthKey();
      } catch {
        // Non-fatal if user cancels autofill key binding; legacy enc_v1 remains fallback
      }
    }
  } finally {
    endSystemDialog();
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(BIOMETRIC_ENABLED_FLAG_KEY, '1');
  }
}

/**
 * Unlocks the vault using hardware-backed AndroidKeyStore biometrics.
 * Unwraps the Vault Encryption Key natively inside BiometricPrompt.CryptoObject.
 */
export async function unlockWithBiometric(): Promise<Uint8Array> {
  purgeLegacyLocalStorageBiometrics();

  if (!hasBiometricUnlock()) {
    throw new AuthenticationFailedError('Biometric unlock is not enabled on this device');
  }

  const unwrapRes = await aegisBiometricClient.unwrapSecretWithBiometric({
    title: 'AegisVault Unlock',
    subtitle: 'Verify fingerprint or face to decrypt your vault',
    negativeButtonText: 'Use Master Password',
  });

  if (!unwrapRes.success || !unwrapRes.secretBase64) {
    if (unwrapRes.invalidated) {
      clearBiometricUnlock();
    }
    throw new AuthenticationFailedError(
      unwrapRes.error || 'Biometric authentication failed or was canceled'
    );
  }

  await cryptoProvider.init();
  return cryptoProvider.fromBase64(unwrapRes.secretBase64);
}

/**
 * Disables and purges biometric unlock credentials from both native Keystore and localStorage.
 */
export function clearBiometricUnlock(): void {
  purgeLegacyLocalStorageBiometrics();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(BIOMETRIC_ENABLED_FLAG_KEY);
  }
  void aegisBiometricClient.clearBiometricVaultKey().catch(() => {
    // Best-effort native cleanup
  });
}
