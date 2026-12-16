import { AuthenticationFailedError, ValidationError } from '@/lib/errors/VaultError';

const QUICK_PIN_STORAGE_KEY = 'aegisvault_quick_pin_v1';

/**
 * Unconditionally purges legacy localStorage Quick PIN records to prevent
 * offline brute-force attacks against wrapped vault keys.
 */
export function purgeLegacyQuickPin(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(QUICK_PIN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Disabled on Web/PWA: storing PIN-wrapped keys in localStorage allows offline brute-force.
 */
export async function setupQuickPin(_pin: string, _vaultKey: Uint8Array): Promise<void> {
  purgeLegacyQuickPin();
  throw new ValidationError(
    'Web Quick PIN has been disabled for offline brute-force protection. Use Master Password or Hardware Biometrics.'
  );
}

/**
 * Always returns false on Web/PWA; purges any legacy Quick PIN record if present.
 */
export function hasQuickPin(): boolean {
  purgeLegacyQuickPin();
  return false;
}

/**
 * Returns 0 because Web Quick PIN is disabled.
 */
export function getQuickPinRemainingAttempts(): number {
  return 0;
}

/**
 * Disabled on Web/PWA; purges any legacy record and requires Master Password.
 */
export async function unwrapWithQuickPin(_pin: string): Promise<Uint8Array> {
  purgeLegacyQuickPin();
  throw new AuthenticationFailedError(
    'Web Quick PIN has been disabled for offline brute-force protection. Please unlock with your Master Password.'
  );
}

/**
 * Clears any legacy Quick PIN data from localStorage.
 */
export function clearQuickPin(): void {
  purgeLegacyQuickPin();
}
