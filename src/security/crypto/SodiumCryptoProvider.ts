import sodium from 'libsodium-wrappers-sumo';
import type { CryptoProvider, KdfParams, AeadEncryptionResult } from './CryptoProvider';
import { CryptoOperationFailedError } from '@/lib/errors/VaultError';
import { logger } from '@/lib/logger';

interface WrappedBytes {
  readonly bytes: Uint8Array;
  readonly isClone: boolean;
}

export class SodiumCryptoProvider implements CryptoProvider {
  private isReady = false;
  private SodiumUint8Array: (new (len: number) => Uint8Array) | null = null;

  async init(): Promise<void> {
    if (this.isReady) return;
    await sodium.ready;
    this.SodiumUint8Array = (
      sodium.randombytes_buf(0) as unknown as { constructor: new (len: number) => Uint8Array }
    ).constructor;
    this.isReady = true;
    logger.debug('SodiumCryptoProvider initialized successfully', { component: 'SodiumCryptoProvider' });
  }

  /**
   * Normalizes a byte array to the Uint8Array constructor of the libsodium realm
   * without unnecessary cloning when the buffer already belongs to that realm.
   */
  private toSodiumBytes(arr: Uint8Array): WrappedBytes {
    const Ctor = this.SodiumUint8Array;
    if (Ctor && arr instanceof Ctor) {
      return { bytes: arr, isClone: false };
    }
    const result = Ctor ? new Ctor(arr.length) : new Uint8Array(arr.length);
    result.set(arr);
    return { bytes: result, isClone: true };
  }

  private toOptionalSodiumBytes(arr?: Uint8Array | null): WrappedBytes | null {
    if (!arr) return null;
    return this.toSodiumBytes(arr);
  }

  private ensureReady(): void {
    if (!this.isReady) {
      throw new CryptoOperationFailedError('SodiumCryptoProvider not initialized. Call init() first.');
    }
  }

  randomBytes(length: number): Uint8Array {
    this.ensureReady();
    return sodium.randombytes_buf(length);
  }

  async deriveKeyFromPassword(input: {
    readonly password: string;
    readonly salt: Uint8Array;
    readonly params: KdfParams;
  }): Promise<Uint8Array> {
    this.ensureReady();
    const saltWrap = this.toSodiumBytes(input.salt);
    try {
      const memLimit = input.params.memoryCost;
      const opsLimit = input.params.timeCost;
      const alg = sodium.crypto_pwhash_ALG_ARGON2ID13;

      const key = sodium.crypto_pwhash(
        32, // 256-bit key
        input.password,
        saltWrap.bytes,
        opsLimit,
        memLimit,
        alg
      );
      return key;
    } catch (err) {
      throw new CryptoOperationFailedError('Password key derivation (Argon2id) failed', err);
    } finally {
      if (saltWrap.isClone) this.memzero(saltWrap.bytes);
    }
  }

  aeadEncrypt(input: {
    readonly plaintext: Uint8Array;
    readonly key: Uint8Array;
    readonly aad?: Uint8Array;
    readonly nonce?: Uint8Array;
  }): AeadEncryptionResult {
    this.ensureReady();
    const plaintextWrap = this.toSodiumBytes(input.plaintext);
    const keyWrap = this.toSodiumBytes(input.key);
    const nonceWrap = input.nonce ? this.toSodiumBytes(input.nonce) : null;
    const aadWrap = this.toOptionalSodiumBytes(input.aad);
    try {
      const nonce = nonceWrap
        ? nonceWrap.bytes
        : sodium.randombytes_buf(sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);

      const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
        plaintextWrap.bytes,
        aadWrap ? aadWrap.bytes : null,
        null,
        nonce,
        keyWrap.bytes
      );

      return {
        nonce,
        ciphertext,
      };
    } catch (err) {
      throw new CryptoOperationFailedError('XChaCha20-Poly1305 encryption failed', err);
    } finally {
      if (plaintextWrap.isClone) this.memzero(plaintextWrap.bytes);
      if (keyWrap.isClone) this.memzero(keyWrap.bytes);
      if (nonceWrap?.isClone) this.memzero(nonceWrap.bytes);
      if (aadWrap?.isClone) this.memzero(aadWrap.bytes);
    }
  }

  aeadDecrypt(input: {
    readonly ciphertext: Uint8Array;
    readonly nonce: Uint8Array;
    readonly key: Uint8Array;
    readonly aad?: Uint8Array;
  }): Uint8Array {
    this.ensureReady();
    const ciphertextWrap = this.toSodiumBytes(input.ciphertext);
    const nonceWrap = this.toSodiumBytes(input.nonce);
    const keyWrap = this.toSodiumBytes(input.key);
    const aadWrap = this.toOptionalSodiumBytes(input.aad);
    try {
      const plaintext = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
        null,
        ciphertextWrap.bytes,
        aadWrap ? aadWrap.bytes : null,
        nonceWrap.bytes,
        keyWrap.bytes
      );
      return plaintext;
    } catch (err) {
      throw new CryptoOperationFailedError('XChaCha20-Poly1305 authentication/decryption failed', err);
    } finally {
      if (ciphertextWrap.isClone) this.memzero(ciphertextWrap.bytes);
      if (nonceWrap.isClone) this.memzero(nonceWrap.bytes);
      if (keyWrap.isClone) this.memzero(keyWrap.bytes);
      if (aadWrap?.isClone) this.memzero(aadWrap.bytes);
    }
  }

  deriveSubkey(input: {
    readonly rootKey: Uint8Array;
    readonly context: string;
    readonly length: number;
    readonly subkeyId?: number;
  }): Uint8Array {
    this.ensureReady();
    const rootKeyWrap = this.toSodiumBytes(input.rootKey);
    try {
      const padContext = input.context.padEnd(8, '_').slice(0, 8);
      const subkeyId = input.subkeyId ?? 1;

      return sodium.crypto_kdf_derive_from_key(
        input.length,
        subkeyId,
        padContext,
        rootKeyWrap.bytes
      );
    } catch (err) {
      throw new CryptoOperationFailedError('Subkey derivation failed', err);
    } finally {
      if (rootKeyWrap.isClone) this.memzero(rootKeyWrap.bytes);
    }
  }

  memzero(bytes: Uint8Array): void {
    if (!bytes || bytes.length === 0) return;
    try {
      if (
        this.isReady &&
        this.SodiumUint8Array &&
        bytes instanceof this.SodiumUint8Array &&
        typeof sodium.memzero === 'function'
      ) {
        sodium.memzero(bytes);
      }
    } catch {
      // Fallback below
    } finally {
      bytes.fill(0);
    }
  }

  // Encoding helpers
  toBase64(bytes: Uint8Array): string {
    this.ensureReady();
    const wrapped = this.toSodiumBytes(bytes);
    try {
      return sodium.to_base64(wrapped.bytes, sodium.base64_variants.ORIGINAL);
    } finally {
      if (wrapped.isClone) this.memzero(wrapped.bytes);
    }
  }

  fromBase64(b64: string): Uint8Array {
    this.ensureReady();
    return sodium.from_base64(b64, sodium.base64_variants.ORIGINAL);
  }

  fromString(text: string): Uint8Array {
    this.ensureReady();
    return sodium.from_string(text);
  }

  toString(bytes: Uint8Array): string {
    this.ensureReady();
    const wrapped = this.toSodiumBytes(bytes);
    try {
      return sodium.to_string(wrapped.bytes);
    } finally {
      if (wrapped.isClone) this.memzero(wrapped.bytes);
    }
  }
}

export const cryptoProvider = new SodiumCryptoProvider();
