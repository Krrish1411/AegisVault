import { SodiumCryptoProvider, cryptoProvider } from './SodiumCryptoProvider';
import type { KdfParams } from './CryptoProvider';
import type { CryptoWorkerRequest, CryptoWorkerResponse } from '@/workers/crypto.worker';
import { generateSecureId } from '@/lib/security/ids';

const WORKER_KDF_TIMEOUT_MS = 15_000;

export async function deriveKeyInWorker(input: {
  readonly password: string;
  readonly salt: Uint8Array;
  readonly params: KdfParams;
  readonly fallbackCrypto?: SodiumCryptoProvider;
}): Promise<Uint8Array> {
  const fallback = input.fallbackCrypto ?? cryptoProvider;

  if (typeof Worker === 'undefined') {
    await fallback.init();
    return fallback.deriveKeyFromPassword({
      password: input.password,
      salt: input.salt,
      params: input.params,
    });
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    let settled = false;
    let worker: Worker | null = null;

    const cleanup = () => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Worker Argon2id key derivation timed out'));
    }, WORKER_KDF_TIMEOUT_MS);

    try {
      worker = new Worker(new URL('../../workers/crypto.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      clearTimeout(timer);
      settled = true;
      void fallback
        .init()
        .then(() =>
          fallback.deriveKeyFromPassword({
            password: input.password,
            salt: input.salt,
            params: input.params,
          })
        )
        .then(resolve, reject);
      return;
    }

    const requestId = generateSecureId('kdf');

    worker.onmessage = (event: MessageEvent<CryptoWorkerResponse>) => {
      if (settled || event.data.requestId !== requestId) return;
      settled = true;
      clearTimeout(timer);
      cleanup();

      if (event.data.success && event.data.key) {
        resolve(event.data.key);
      } else {
        reject(new Error(event.data.error ?? 'Worker key derivation failed'));
      }
    };

    worker.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      void fallback
        .init()
        .then(() =>
          fallback.deriveKeyFromPassword({
            password: input.password,
            salt: input.salt,
            params: input.params,
          })
        )
        .then(resolve, reject);
    };

    const req: CryptoWorkerRequest = {
      type: 'DERIVE_KEY_REQUEST',
      requestId,
      password: input.password,
      salt: new Uint8Array(input.salt),
      params: input.params,
    };

    worker.postMessage(req);
  });
}
