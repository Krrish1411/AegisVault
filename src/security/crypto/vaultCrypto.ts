import { SodiumCryptoProvider, cryptoProvider } from './SodiumCryptoProvider';
import { VaultLockedError } from '@/lib/errors/VaultError';
import { deriveKeyInWorker } from './workerKdfClient';
import type { EncryptedVaultContainer, KdfParams } from './types';
import type { DecryptedVaultDomain } from '@/domain/vault/types';
import { DOMAIN_CONTEXTS } from './domain-separation';
import {
  FORMAT_VERSION,
  CRYPTO_PROFILE,
  validateDecryptedVault,
  validateEncryptedContainer,
  serializeDecryptedVault,
} from '@/security/serialization/vaultSerializer';
import {
  AuthenticationFailedError,
  VaultCorruptedError,
  UnsupportedVaultVersionError,
  CryptoOperationFailedError,
} from '@/lib/errors/VaultError';
import { normalizeRecoveryPhrase, validateRecoveryPhrase, generateRecoveryPhrase } from './bip39';

export interface CreateVaultCryptoResult {
  readonly container: EncryptedVaultContainer;
  readonly vaultKey: Uint8Array;
  readonly recoveryPhrase: string;
}

export const DEFAULT_ARGON2ID_PARAMS: KdfParams = {
  algorithm: 'argon2id',
  memoryCost: 67108864, // 64 MB
  timeCost: 3, // OWASP 64 MB / 3-pass Argon2id
  parallelism: 1,
};

export function buildKeyWrapAad(
  formatVersion: number,
  cryptoProfile: string,
  kdf: { salt: string; memoryCost: number; timeCost: number; parallelism: number },
  crypto: SodiumCryptoProvider
): Uint8Array {
  return crypto.fromString(
    `aegis-wrap-v1|${formatVersion}|${cryptoProfile}|${kdf.salt}|${kdf.memoryCost}|${kdf.timeCost}|${kdf.parallelism}`
  );
}

export function buildPayloadAad(
  formatVersion: number,
  cryptoProfile: string,
  crypto: SodiumCryptoProvider
): Uint8Array {
  return crypto.fromString(`aegis-payload-v1|${formatVersion}|${cryptoProfile}`);
}

export function deriveVaultPayloadKey(
  vaultKey: Uint8Array,
  crypto: SodiumCryptoProvider
): Uint8Array {
  return crypto.deriveSubkey({
    rootKey: vaultKey,
    context: DOMAIN_CONTEXTS.VAULT_ENCRYPTION,
    length: 32,
    subkeyId: 1,
  });
}

const LEGACY_BETA_ARGON2ID_PARAMS: KdfParams = {
  algorithm: 'argon2id',
  memoryCost: 67108864, // 64 MB
  timeCost: 2,
  parallelism: 1,
};

/**
 * Derives a key from a BIP39 recovery phrase using Argon2id.
 */
async function deriveRecoveryKey(
  recoveryPhrase: string,
  salt: Uint8Array,
  crypto: SodiumCryptoProvider,
  kdfParams: KdfParams = DEFAULT_ARGON2ID_PARAMS
): Promise<Uint8Array> {
  const normalized = normalizeRecoveryPhrase(recoveryPhrase);
  if (!validateRecoveryPhrase(normalized)) {
    throw new AuthenticationFailedError('Invalid BIP39 recovery phrase checksum or wordlist');
  }

  return await deriveKeyInWorker({
    password: normalized,
    salt,
    params: kdfParams,
    fallbackCrypto: crypto,
  });
}

/**
 * Wraps a 256-bit Vault Encryption Key with a BIP39 recovery phrase.
 */
export async function wrapVaultKeyWithRecovery(
  vaultKey: Uint8Array,
  recoveryPhrase: string,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<NonNullable<EncryptedVaultContainer['recoveryWrap']>> {
  await crypto.init();
  const salt = crypto.randomBytes(16);
  const recoveryKey = await deriveRecoveryKey(recoveryPhrase, salt, crypto);
  const saltB64 = crypto.toBase64(salt);
  const aad = crypto.fromString(`aegis-recovery-v1|${saltB64}`);

  try {
    const wrapResult = crypto.aeadEncrypt({
      plaintext: vaultKey,
      key: recoveryKey,
      aad,
    });

    return {
      scheme: 'xchacha20poly1305-ietf',
      salt: saltB64,
      nonce: crypto.toBase64(wrapResult.nonce),
      wrappedVaultKey: crypto.toBase64(wrapResult.ciphertext),
      kdf: {
        algorithm: 'argon2id',
        memoryCost: DEFAULT_ARGON2ID_PARAMS.memoryCost,
        timeCost: DEFAULT_ARGON2ID_PARAMS.timeCost,
        parallelism: DEFAULT_ARGON2ID_PARAMS.parallelism,
      },
    };
  } finally {
    crypto.memzero(recoveryKey);
  }
}

/**
 * Unwraps a 256-bit Vault Encryption Key from a recovery wrap structure.
 */
export async function unwrapVaultKeyWithRecovery(
  recoveryWrap: NonNullable<EncryptedVaultContainer['recoveryWrap']>,
  recoveryPhrase: string,
  crypto: SodiumCryptoProvider = cryptoProvider,
  formatVersion: number = FORMAT_VERSION
): Promise<Uint8Array> {
  await crypto.init();
  const salt = crypto.fromBase64(recoveryWrap.salt);
  const primaryParams: KdfParams = recoveryWrap.kdf ?? DEFAULT_ARGON2ID_PARAMS;
  const recoveryKey = await deriveRecoveryKey(recoveryPhrase, salt, crypto, primaryParams);
  let legacyRecoveryKey: Uint8Array | null = null;
  const aad = crypto.fromString(`aegis-recovery-v1|${recoveryWrap.salt}`);

  try {
    const nonce = crypto.fromBase64(recoveryWrap.nonce);
    const ciphertext = crypto.fromBase64(recoveryWrap.wrappedVaultKey);
    try {
      return crypto.aeadDecrypt({
        ciphertext,
        nonce,
        key: recoveryKey,
        aad,
      });
    } catch (primaryErr) {
      if (formatVersion === 1) {
        try {
          // Compatibility fallback for legacy v1 recovery wraps created without AAD
          return crypto.aeadDecrypt({
            ciphertext,
            nonce,
            key: recoveryKey,
          });
        } catch {
          // Continue to legacy timeCost: 2 check if applicable
        }
      }

      // Pre-v1.0 beta vaults lacked recoveryWrap.kdf and used timeCost: 2
      if (!recoveryWrap.kdf) {
        legacyRecoveryKey = await deriveRecoveryKey(
          recoveryPhrase,
          salt,
          crypto,
          LEGACY_BETA_ARGON2ID_PARAMS
        );
        try {
          return crypto.aeadDecrypt({
            ciphertext,
            nonce,
            key: legacyRecoveryKey,
            aad,
          });
        } catch (legacyAadErr) {
          if (formatVersion === 1) {
            return crypto.aeadDecrypt({
              ciphertext,
              nonce,
              key: legacyRecoveryKey,
            });
          }
          throw legacyAadErr;
        }
      }

      throw primaryErr;
    }
  } catch (err) {
    throw new AuthenticationFailedError('Invalid recovery phrase or corrupted recovery wrapping', err);
  } finally {
    crypto.memzero(recoveryKey);
    if (legacyRecoveryKey) {
      crypto.memzero(legacyRecoveryKey);
    }
  }
}

/**
 * Shared authenticated payload decryption with domain-separated subkey + AAD and v1 legacy fallback.
 */
export async function decryptVaultPayloadWithKey(
  container: EncryptedVaultContainer,
  vaultKey: Uint8Array,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<DecryptedVaultDomain> {
  await crypto.init();
  const payloadNonce = crypto.fromBase64(container.payload.nonce);
  const payloadCiphertext = crypto.fromBase64(container.payload.ciphertext);
  const payloadKey = deriveVaultPayloadKey(vaultKey, crypto);
  const payloadAad = buildPayloadAad(container.formatVersion, container.cryptoProfile, crypto);

  let decryptedBytes: Uint8Array;
  try {
    try {
      decryptedBytes = crypto.aeadDecrypt({
        ciphertext: payloadCiphertext,
        nonce: payloadNonce,
        key: payloadKey,
        aad: payloadAad,
      });
    } catch (aadErr) {
      if (container.formatVersion !== 1) {
        throw aadErr;
      }
      // Legacy v1 compatibility (pre-AAD / pre-subkey containers)
      decryptedBytes = crypto.aeadDecrypt({
        ciphertext: payloadCiphertext,
        nonce: payloadNonce,
        key: vaultKey,
      });
    }
  } catch (err) {
    throw new VaultCorruptedError('Authenticated payload decryption failed. Vault may have been tampered with.', err);
  } finally {
    crypto.memzero(payloadKey);
  }

  try {
    const decryptedJson = crypto.toString(decryptedBytes);
    return validateDecryptedVault(decryptedJson);
  } finally {
    crypto.memzero(decryptedBytes);
  }
}

/**
 * Initializes and encrypts a new vault with a random 256-bit Vault Key wrapped by Master Password and Recovery Key.
 */
export async function createEncryptedVault(
  masterPassword: string,
  initialDomain: DecryptedVaultDomain,
  recoveryPhrase?: string,
  kdfParams = DEFAULT_ARGON2ID_PARAMS,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<CreateVaultCryptoResult> {
  await crypto.init();
  const activeRecoveryPhrase = recoveryPhrase ? recoveryPhrase.trim() : generateRecoveryPhrase();

  const vaultKey = crypto.randomBytes(32);
  const salt = crypto.randomBytes(16);
  const saltB64 = crypto.toBase64(salt);

  const passwordKey = await deriveKeyInWorker({
    password: masterPassword,
    salt,
    params: kdfParams,
    fallbackCrypto: crypto,
  });

  const payloadKey = deriveVaultPayloadKey(vaultKey, crypto);
  try {
    const wrapAad = buildKeyWrapAad(
      FORMAT_VERSION,
      CRYPTO_PROFILE,
      {
        salt: saltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      crypto
    );

    const wrappedKeyResult = crypto.aeadEncrypt({
      plaintext: vaultKey,
      key: passwordKey,
      aad: wrapAad,
    });

    const recoveryWrap = await wrapVaultKeyWithRecovery(vaultKey, activeRecoveryPhrase, crypto);

    const serialized = serializeDecryptedVault(initialDomain);
    const payloadBytes = crypto.fromString(serialized);
    const payloadAad = buildPayloadAad(FORMAT_VERSION, CRYPTO_PROFILE, crypto);
    const payloadResult = crypto.aeadEncrypt({
      plaintext: payloadBytes,
      key: payloadKey,
      aad: payloadAad,
    });
    crypto.memzero(payloadBytes);

    const container: EncryptedVaultContainer = {
      formatVersion: FORMAT_VERSION,
      cryptoProfile: CRYPTO_PROFILE,
      kdf: {
        algorithm: 'argon2id',
        salt: saltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      keyWrap: {
        scheme: 'xchacha20poly1305-ietf',
        nonce: crypto.toBase64(wrappedKeyResult.nonce),
        wrappedVaultKey: crypto.toBase64(wrappedKeyResult.ciphertext),
      },
      payload: {
        nonce: crypto.toBase64(payloadResult.nonce),
        ciphertext: crypto.toBase64(payloadResult.ciphertext),
      },
      recoveryWrap,
    };

    validateEncryptedContainer(container);

    return {
      container,
      vaultKey,
      recoveryPhrase: activeRecoveryPhrase,
    };
  } finally {
    crypto.memzero(passwordKey);
    crypto.memzero(payloadKey);
  }
}

/**
 * Unlocks and decrypts an encrypted vault container using the master password.
 */
export async function unlockEncryptedVault(
  masterPassword: string,
  rawContainer: unknown,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<{ domain: DecryptedVaultDomain; vaultKey: Uint8Array }> {
  await crypto.init();

  const container = validateEncryptedContainer(rawContainer);

  if (container.formatVersion > FORMAT_VERSION) {
    throw new UnsupportedVaultVersionError(container.formatVersion);
  }

  const salt = crypto.fromBase64(container.kdf.salt);
  let passwordKey: Uint8Array;
  try {
    passwordKey = await deriveKeyInWorker({
      password: masterPassword,
      salt,
      params: container.kdf,
      fallbackCrypto: crypto,
    });
  } catch (err) {
    throw new AuthenticationFailedError('Failed to derive key from password', err);
  }

  let vaultKey: Uint8Array;
  try {
    const wrapNonce = crypto.fromBase64(container.keyWrap.nonce);
    const wrapCiphertext = crypto.fromBase64(container.keyWrap.wrappedVaultKey);
    const wrapAad = buildKeyWrapAad(container.formatVersion, container.cryptoProfile, container.kdf, crypto);
    try {
      vaultKey = crypto.aeadDecrypt({
        ciphertext: wrapCiphertext,
        nonce: wrapNonce,
        key: passwordKey,
        aad: wrapAad,
      });
    } catch (aadErr) {
      if (container.formatVersion !== 1) {
        throw aadErr;
      }
      // Legacy v1 compatibility fallback (pre-AAD wrap)
      vaultKey = crypto.aeadDecrypt({
        ciphertext: wrapCiphertext,
        nonce: wrapNonce,
        key: passwordKey,
      });
    }
  } catch (err) {
    throw new AuthenticationFailedError('Incorrect master password or corrupted key wrapping', err);
  } finally {
    crypto.memzero(passwordKey);
  }

  try {
    const domain = await decryptVaultPayloadWithKey(container, vaultKey, crypto);
    return {
      domain,
      vaultKey,
    };
  } catch (err) {
    crypto.memzero(vaultKey);
    throw err;
  }
}

/**
 * Unlocks and decrypts an encrypted vault container using a BIP39 recovery phrase.
 */
export async function unlockEncryptedVaultWithRecovery(
  recoveryPhrase: string,
  rawContainer: unknown,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<{ domain: DecryptedVaultDomain; vaultKey: Uint8Array }> {
  await crypto.init();

  const container = validateEncryptedContainer(rawContainer);
  if (container.formatVersion > FORMAT_VERSION) {
    throw new UnsupportedVaultVersionError(container.formatVersion);
  }

  if (!container.recoveryWrap) {
    throw new CryptoOperationFailedError('No recovery key wrapping found in this vault container');
  }

  const vaultKey = await unwrapVaultKeyWithRecovery(
    container.recoveryWrap,
    recoveryPhrase,
    crypto,
    container.formatVersion
  );

  try {
    const domain = await decryptVaultPayloadWithKey(container, vaultKey, crypto);
    return {
      domain,
      vaultKey,
    };
  } catch (err) {
    crypto.memzero(vaultKey);
    throw err;
  }
}

/**
 * Changes master password by re-wrapping the existing 256-bit Vault Key with a newly derived PDK.
 * Preserves all underlying encrypted items, notes, folders, and recovery wraps.
 */
export async function rewrapVaultKeyWithNewPassword(
  vaultKey: Uint8Array,
  newMasterPassword: string,
  currentContainer: EncryptedVaultContainer,
  kdfParams = DEFAULT_ARGON2ID_PARAMS,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<EncryptedVaultContainer> {
  await crypto.init();

  const newSalt = crypto.randomBytes(16);
  const newSaltB64 = crypto.toBase64(newSalt);
  const newPasswordKey = await deriveKeyInWorker({
    password: newMasterPassword,
    salt: newSalt,
    params: kdfParams,
    fallbackCrypto: crypto,
  });

  try {
    const wrapAad = buildKeyWrapAad(
      currentContainer.formatVersion,
      currentContainer.cryptoProfile,
      {
        salt: newSaltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      crypto
    );

    const wrappedKeyResult = crypto.aeadEncrypt({
      plaintext: vaultKey,
      key: newPasswordKey,
      aad: wrapAad,
    });

    const nextContainer: EncryptedVaultContainer = {
      ...currentContainer,
      kdf: {
        algorithm: 'argon2id',
        salt: newSaltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      keyWrap: {
        scheme: 'xchacha20poly1305-ietf',
        nonce: crypto.toBase64(wrappedKeyResult.nonce),
        wrappedVaultKey: crypto.toBase64(wrappedKeyResult.ciphertext),
      },
    };

    validateEncryptedContainer(nextContainer);
    return nextContainer;
  } finally {
    crypto.memzero(newPasswordKey);
  }
}

/**
 * Re-encrypts an updated domain model with a domain-separated subkey, preserving key wrap metadata.
 */
export async function reencryptVaultPayload(
  domain: DecryptedVaultDomain,
  vaultKey: Uint8Array,
  currentContainer: EncryptedVaultContainer,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<EncryptedVaultContainer> {
  if (!vaultKey || vaultKey.length !== 32 || vaultKey.every((b) => b === 0)) {
    throw new VaultLockedError('Refusing to encrypt vault with an invalid or zeroed session key.');
  }
  await crypto.init();

  const payloadKey = deriveVaultPayloadKey(vaultKey, crypto);
  const serialized = serializeDecryptedVault(domain);
  const payloadBytes = crypto.fromString(serialized);

  try {
    const payloadAad = buildPayloadAad(FORMAT_VERSION, CRYPTO_PROFILE, crypto);
    const payloadResult = crypto.aeadEncrypt({
      plaintext: payloadBytes,
      key: payloadKey,
      aad: payloadAad,
    });

    const nextContainer: EncryptedVaultContainer = {
      ...currentContainer,
      formatVersion: FORMAT_VERSION,
      cryptoProfile: CRYPTO_PROFILE,
      payload: {
        nonce: crypto.toBase64(payloadResult.nonce),
        ciphertext: crypto.toBase64(payloadResult.ciphertext),
      },
    };

    validateEncryptedContainer(nextContainer);
    return nextContainer;
  } finally {
    crypto.memzero(payloadBytes);
    crypto.memzero(payloadKey);
  }
}
