import { describe, it, expect, beforeAll } from 'vitest';
import { SodiumCryptoProvider } from './SodiumCryptoProvider';

describe('SodiumCryptoProvider', () => {
  const provider = new SodiumCryptoProvider();

  beforeAll(async () => {
    await provider.init();
  });

  it('should generate secure random bytes of specified length', () => {
    const bytes16 = provider.randomBytes(16);
    const bytes32 = provider.randomBytes(32);
    expect(bytes16.length).toBe(16);
    expect(bytes32.length).toBe(32);
    expect(bytes16).not.toEqual(provider.randomBytes(16));
  });

  it('should derive deterministic 32-byte key from password and salt using Argon2id', async () => {
    const salt = provider.randomBytes(16);
    const params = {
      algorithm: 'argon2id' as const,
      memoryCost: 67108864, // 64 MB
      timeCost: 2,
      parallelism: 1,
    };

    const key1 = await provider.deriveKeyFromPassword({
      password: 'correct-master-password',
      salt,
      params,
    });

    const key2 = await provider.deriveKeyFromPassword({
      password: 'correct-master-password',
      salt,
      params,
    });

    const wrongKey = await provider.deriveKeyFromPassword({
      password: 'wrong-master-password',
      salt,
      params,
    });

    expect(key1.length).toBe(32);
    expect(key1).toEqual(key2);
    expect(key1).not.toEqual(wrongKey);
  });

  it('should perform authenticated XChaCha20-Poly1305 encryption and decryption', () => {
    const key = provider.randomBytes(32);
    const plaintext = provider.fromString('Top secret message payload');

    const encrypted = provider.aeadEncrypt({
      plaintext,
      key,
    });

    expect(encrypted.nonce.length).toBe(24);
    expect(encrypted.ciphertext.length).toBeGreaterThan(plaintext.length);

    const decrypted = provider.aeadDecrypt({
      ciphertext: encrypted.ciphertext,
      nonce: encrypted.nonce,
      key,
    });

    expect(provider.toString(decrypted)).toBe('Top secret message payload');
  });

  it('should throw when decrypting with tampered ciphertext (authenticated encryption verification)', () => {
    const key = provider.randomBytes(32);
    const plaintext = provider.fromString('Important secret');

    const encrypted = provider.aeadEncrypt({
      plaintext,
      key,
    });

    // Tamper with a byte
    const tampered = new Uint8Array(encrypted.ciphertext);
    tampered[0] = (tampered[0] ?? 0) ^ 0xff;

    expect(() =>
      provider.aeadDecrypt({
        ciphertext: tampered,
        nonce: encrypted.nonce,
        key,
      })
    ).toThrow();
  });

  it('should throw when decrypting with incorrect key', () => {
    const key = provider.randomBytes(32);
    const wrongKey = provider.randomBytes(32);
    const plaintext = provider.fromString('Important secret');

    const encrypted = provider.aeadEncrypt({
      plaintext,
      key,
    });

    expect(() =>
      provider.aeadDecrypt({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        key: wrongKey,
      })
    ).toThrow();
  });

  it('should securely zero sensitive byte buffers via memzero', () => {
    const sensitive = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    provider.memzero(sensitive);
    expect(Array.from(sensitive)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('should zero sodium-realm buffers in-place without throwing across realms', () => {
    const sodiumBuf = provider.randomBytes(32);
    expect(sodiumBuf.some((b) => b !== 0)).toBe(true);
    provider.memzero(sodiumBuf);
    expect(Array.from(sodiumBuf).every((b) => b === 0)).toBe(true);

    const crossRealmBuf = new Uint8Array([42, 99, 255]);
    expect(() => provider.memzero(crossRealmBuf)).not.toThrow();
    expect(Array.from(crossRealmBuf)).toEqual([0, 0, 0]);
  });
});
