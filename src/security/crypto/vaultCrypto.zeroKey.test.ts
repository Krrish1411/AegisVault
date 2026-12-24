import { describe, it, expect, beforeEach } from 'vitest';
import { reencryptVaultPayload } from './vaultCrypto';
import { VaultLockedError } from '@/lib/errors/VaultError';
import type { DecryptedVaultDomain } from '@/domain/vault/types';
import type { EncryptedVaultContainer } from './types';

describe('vaultCrypto zero-key guard', () => {
  beforeEach(() => {
    // no-op
  });

  it('rejects reencryptVaultPayload when vaultKey is all zeros', async () => {
    const zeroKey = new Uint8Array(32);
    const dummyDomain = {} as DecryptedVaultDomain;
    const dummyContainer = {} as EncryptedVaultContainer;

    await expect(
      reencryptVaultPayload(dummyDomain, zeroKey, dummyContainer)
    ).rejects.toThrow(VaultLockedError);
  });
});
