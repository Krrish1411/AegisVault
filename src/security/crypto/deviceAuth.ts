import { cryptoProvider } from './SodiumCryptoProvider';
import { AuthenticationFailedError, ValidationError } from '@/lib/errors/VaultError';

const QUICK_PIN_STORAGE_KEY = 'aegisvault_quick_pin_v1';
const MAX_FAILED_ATTEMPTS = 3;

const QUICK_PIN_KDF_PARAMS = {
  algorithm: 'argon2id' as const,
  memoryCost: 33554432, // 32 MB memory-hard
  timeCost: 2,
  parallelism: 1,
};

export interface StoredQuickPinRecord {
  readonly version: 2;
  readonly salt: string; // Base64
  readonly nonce: string; // Base64
  readonly wrappedKey: string; // Base64
  readonly failedAttempts: number;
  readonly createdAt: string;
}

function isTrivialPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true; // e.g. 000000, 111111
  let asc = true;
  let desc = true;
  for (let i = 1; i < pin.length; i++) {
    const prev = pin.charCodeAt(i - 1);
    const curr = pin.charCodeAt(i);
    if (curr !== prev + 1) asc = false;
    if (curr !== prev - 1) desc = false;
  }
  return asc || desc;
}

function buildQuickPinAad(saltB64: string, createdAt: string): Uint8Array {
  return cryptoProvider.fromString(`aegis-quick-pin-v2|${saltB64}|${createdAt}`);
}

async function derivePinKeyArgon2(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  return await cryptoProvider.deriveKeyFromPassword({
    password: pin.trim(),
    salt,
    params: QUICK_PIN_KDF_PARAMS,
  });
}

/**
 * Configures Quick PIN unlock by wrapping the Vault Encryption Key with Argon2id + XChaCha20-Poly1305.
 * Requires 6–12 digits and blocks trivial repeated/sequential PINs.
 */
export async function setupQuickPin(pin: string, vaultKey: Uint8Array): Promise<void> {
  const cleanPin = pin.trim();
  if (!/^\d{6,12}$/.test(cleanPin)) {
    throw new ValidationError('Quick PIN must be between 6 and 12 digits');
  }
  if (isTrivialPin(cleanPin)) {
    throw new ValidationError('Please choose a less predictable PIN (avoid repeated or sequential digits)');
  }

  await cryptoProvider.init();
  const salt = cryptoProvider.randomBytes(16);
  const saltB64 = cryptoProvider.toBase64(salt);
  const createdAt = new Date().toISOString();
  const pinKey = await derivePinKeyArgon2(cleanPin, salt);

  try {
    const aad = buildQuickPinAad(saltB64, createdAt);
    const encResult = cryptoProvider.aeadEncrypt({
      plaintext: vaultKey,
      key: pinKey,
      aad,
    });

    const record: StoredQuickPinRecord = {
      version: 2,
      salt: saltB64,
      nonce: cryptoProvider.toBase64(encResult.nonce),
      wrappedKey: cryptoProvider.toBase64(encResult.ciphertext),
      failedAttempts: 0,
      createdAt,
    };

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(QUICK_PIN_STORAGE_KEY, JSON.stringify(record));
    }
  } finally {
    cryptoProvider.memzero(pinKey);
  }
}

/**
 * Checks if a v2 Quick PIN is configured on this device and has not been locked out.
 */
export function hasQuickPin(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(QUICK_PIN_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredQuickPinRecord>;
    if (parsed.version !== 2) {
      // Purge legacy weak PBKDF2 v1 Quick PIN records automatically
      clearQuickPin();
      return false;
    }
    return Boolean(parsed.wrappedKey && (parsed.failedAttempts ?? 0) < MAX_FAILED_ATTEMPTS);
  } catch {
    return false;
  }
}

/**
 * Returns the number of remaining failed attempts before lockout.
 */
export function getQuickPinRemainingAttempts(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(QUICK_PIN_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<StoredQuickPinRecord>;
    if (parsed.version !== 2) return 0;
    return Math.max(0, MAX_FAILED_ATTEMPTS - (parsed.failedAttempts || 0));
  } catch {
    return 0;
  }
}

/**
 * Unwraps the Vault Encryption Key using the device PIN.
 * Automatically clears stored credentials and locks out after 3 failed attempts.
 */
export async function unwrapWithQuickPin(pin: string): Promise<Uint8Array> {
  if (typeof localStorage === 'undefined') {
    throw new AuthenticationFailedError('Local storage unavailable');
  }

  const raw = localStorage.getItem(QUICK_PIN_STORAGE_KEY);
  if (!raw) {
    throw new AuthenticationFailedError('No Quick PIN configured on this device');
  }

  let record: StoredQuickPinRecord;
  try {
    record = JSON.parse(raw);
    if (record.version !== 2 || !record.salt || !record.nonce || !record.wrappedKey || !record.createdAt) {
      clearQuickPin();
      throw new AuthenticationFailedError('Legacy or invalid Quick PIN record cleared. Please unlock with Master Password.');
    }
  } catch (err) {
    clearQuickPin();
    if (err instanceof AuthenticationFailedError) throw err;
    throw new AuthenticationFailedError('Corrupted Quick PIN credentials');
  }

  if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    clearQuickPin();
    throw new AuthenticationFailedError(
      'Too many incorrect Quick PIN attempts. Device quick unlock has been disabled for your security. Please use your Master Password.'
    );
  }

  await cryptoProvider.init();
  const salt = cryptoProvider.fromBase64(record.salt);
  const nonce = cryptoProvider.fromBase64(record.nonce);
  const ciphertext = cryptoProvider.fromBase64(record.wrappedKey);
  const aad = buildQuickPinAad(record.salt, record.createdAt);

  let pinKey: Uint8Array | null = null;
  try {
    pinKey = await derivePinKeyArgon2(pin, salt);
    const vaultKey = cryptoProvider.aeadDecrypt({
      ciphertext,
      nonce,
      key: pinKey,
      aad,
    });

    record = { ...record, failedAttempts: 0 };
    localStorage.setItem(QUICK_PIN_STORAGE_KEY, JSON.stringify(record));

    return vaultKey;
  } catch (err) {
    const newFailCount = (record.failedAttempts || 0) + 1;
    if (newFailCount >= MAX_FAILED_ATTEMPTS) {
      clearQuickPin();
      throw new AuthenticationFailedError(
        'Too many incorrect Quick PIN attempts. Device quick unlock has been disabled. Master Password required.',
        err
      );
    } else {
      record = { ...record, failedAttempts: newFailCount };
      localStorage.setItem(QUICK_PIN_STORAGE_KEY, JSON.stringify(record));
      const remaining = MAX_FAILED_ATTEMPTS - newFailCount;
      throw new AuthenticationFailedError(
        `Incorrect Quick PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before lockout.`,
        err
      );
    }
  } finally {
    if (pinKey) {
      cryptoProvider.memzero(pinKey);
    }
  }
}

/**
 * Removes Quick PIN configuration from this device.
 */
export function clearQuickPin(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(QUICK_PIN_STORAGE_KEY);
  }
}
