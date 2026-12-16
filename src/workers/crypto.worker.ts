import sodium from 'libsodium-wrappers-sumo';
import type { KdfParams } from '@/security/crypto/CryptoProvider';

export interface CryptoWorkerRequest {
  type: 'DERIVE_KEY_REQUEST';
  requestId: string;
  password: string;
  salt: Uint8Array;
  params: KdfParams;
}

export interface CryptoWorkerResponse {
  type: 'DERIVE_KEY_RESPONSE';
  requestId: string;
  success: boolean;
  key?: Uint8Array;
  error?: string;
}

self.onmessage = async (event: MessageEvent<CryptoWorkerRequest>) => {
  const req = event.data;
  if (req.type !== 'DERIVE_KEY_REQUEST') return;

  let saltBuf: Uint8Array | null = null;
  let derivedKey: Uint8Array | null = null;

  try {
    await sodium.ready;
    const SodiumUint8Array = (
      sodium.randombytes_buf(0) as unknown as { constructor: new (len: number) => Uint8Array }
    ).constructor;

    saltBuf = new SodiumUint8Array(req.salt.length);
    saltBuf.set(req.salt);

    derivedKey = sodium.crypto_pwhash(
      32,
      req.password,
      saltBuf,
      req.params.timeCost,
      req.params.memoryCost,
      sodium.crypto_pwhash_ALG_ARGON2ID13
    );

    // Copy into a standard ArrayBuffer-backed Uint8Array so it can be transferred & neutered cleanly
    const transferable = new Uint8Array(derivedKey.length);
    transferable.set(derivedKey);

    const response: CryptoWorkerResponse = {
      type: 'DERIVE_KEY_RESPONSE',
      requestId: req.requestId,
      success: true,
      key: transferable,
    };

    self.postMessage(response, { transfer: [transferable.buffer] });
  } catch (err) {
    const response: CryptoWorkerResponse = {
      type: 'DERIVE_KEY_RESPONSE',
      requestId: req.requestId,
      success: false,
      error: err instanceof Error ? err.message : 'Worker key derivation failed',
    };
    self.postMessage(response);
  } finally {
    if (saltBuf) {
      try {
        sodium.memzero(saltBuf);
      } catch {
        saltBuf.fill(0);
      }
    }
    if (derivedKey) {
      try {
        sodium.memzero(derivedKey);
      } catch {
        derivedKey.fill(0);
      }
    }
  }
};
