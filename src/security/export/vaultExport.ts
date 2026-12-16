import { z } from 'zod';
import { SodiumCryptoProvider, cryptoProvider } from '@/security/crypto/SodiumCryptoProvider';
import { deriveKeyInWorker } from '@/security/crypto/workerKdfClient';
import { DOMAIN_CONTEXTS } from '@/security/crypto/domain-separation';
import { uint8ArrayToBase64, base64ToUint8Array } from '@/domain/attachments/attachmentEngine';
import type { DecryptedVaultDomain } from '@/domain/vault/types';
import type { EncryptedAttachmentRecord } from '@/storage/ports/VaultRepository';
import {
  BoundedArgon2KdfSchema,
  serializeDecryptedVault,
  validateDecryptedVault,
} from '@/security/serialization/vaultSerializer';
import {
  AuthenticationFailedError,
  ImportValidationFailedError,
  UnsupportedVaultVersionError,
  VaultCorruptedError,
} from '@/lib/errors/VaultError';

export const EXPORT_FORMAT = 'aegisvault-export';
export const EXPORT_VERSION = 1;

export const ExportContainerSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.number().int().positive(),
  exportedAt: z.string(),
  kdf: BoundedArgon2KdfSchema,
  cipher: z.literal('xchacha20poly1305'),
  nonce: z.string().min(1),
  ciphertext: z.string().min(1),
  attachments: z
    .array(
      z.object({
        id: z.string(),
        nonce: z.string(),
        ciphertext: z.string(),
        sizeBytes: z.number(),
        checksumSha256: z.string(),
        updatedAt: z.number(),
      })
    )
    .optional(),
  portableAttachments: z
    .array(
      z.object({
        id: z.string(),
        nonce: z.string(),
        ciphertext: z.string(),
        updatedAt: z.number(),
      })
    )
    .optional(),
});

export type ExportVaultContainer = z.infer<typeof ExportContainerSchema>;

export interface PortableAttachmentInput {
  readonly id: string;
  readonly data: Uint8Array;
  readonly updatedAt: number;
}

export interface RestoredAttachmentBlob {
  readonly id: string;
  readonly data: Uint8Array;
  readonly updatedAt: number;
}

export type ImportedVaultResult = DecryptedVaultDomain & {
  bundledAttachments?: EncryptedAttachmentRecord[] | undefined;
  restoredAttachmentBlobs?: RestoredAttachmentBlob[] | undefined;
};

function buildExportAad(
  format: string,
  version: number,
  exportedAt: string,
  kdf: { salt: string; memoryCost: number; timeCost: number; parallelism: number },
  crypto: SodiumCryptoProvider
): Uint8Array {
  return crypto.fromString(
    `aegis-export-v1|${format}|${version}|${exportedAt}|${kdf.salt}|${kdf.memoryCost}|${kdf.timeCost}|${kdf.parallelism}`
  );
}

/**
 * Encrypts full vault domain into an exportable standalone `.aegisvault` container.
 */
export async function exportEncryptedVault(
  domain: DecryptedVaultDomain,
  password: string,
  crypto: SodiumCryptoProvider = cryptoProvider,
  attachmentRecords?: EncryptedAttachmentRecord[],
  portableAttachmentInputs?: PortableAttachmentInput[]
): Promise<string> {
  if (!password) {
    throw new ImportValidationFailedError('Password is required to encrypt backup');
  }

  await crypto.init();

  const salt = crypto.randomBytes(16);
  const saltB64 = crypto.toBase64(salt);
  const exportedAt = new Date().toISOString();
  const kdfParams = {
    algorithm: 'argon2id' as const,
    memoryCost: 67108864, // 64 MB
    timeCost: 3,
    parallelism: 1,
  };

  const exportKey = await deriveKeyInWorker({
    password,
    salt,
    params: kdfParams,
    fallbackCrypto: crypto,
  });
  const backupAttachmentKey = crypto.deriveSubkey({
    rootKey: exportKey,
    context: DOMAIN_CONTEXTS.BACKUP_ATTACHMENTS,
    length: 32,
    subkeyId: 3,
  });

  const serialized = serializeDecryptedVault(domain);
  const plaintext = crypto.fromString(serialized);

  try {
    const aad = buildExportAad(
      EXPORT_FORMAT,
      EXPORT_VERSION,
      exportedAt,
      {
        salt: saltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      crypto
    );

    const encrypted = crypto.aeadEncrypt({
      plaintext,
      key: exportKey,
      aad,
    });

    const portableAttachments = portableAttachmentInputs?.map((att) => {
      const attAad = crypto.fromString(`aegis-export-att-v1|${att.id}`);
      const encAtt = crypto.aeadEncrypt({
        plaintext: att.data,
        key: backupAttachmentKey,
        aad: attAad,
      });
      return {
        id: att.id,
        nonce: uint8ArrayToBase64(encAtt.nonce),
        ciphertext: uint8ArrayToBase64(encAtt.ciphertext),
        updatedAt: att.updatedAt,
      };
    });

    const container: ExportVaultContainer = {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt,
      kdf: {
        algorithm: 'argon2id',
        salt: saltB64,
        memoryCost: kdfParams.memoryCost,
        timeCost: kdfParams.timeCost,
        parallelism: kdfParams.parallelism,
      },
      cipher: 'xchacha20poly1305',
      nonce: crypto.toBase64(encrypted.nonce),
      ciphertext: crypto.toBase64(encrypted.ciphertext),
      ...(attachmentRecords?.length ? { attachments: attachmentRecords } : {}),
      ...(portableAttachments?.length ? { portableAttachments } : {}),
    };

    return JSON.stringify(container, null, 2);
  } finally {
    crypto.memzero(plaintext);
    crypto.memzero(exportKey);
    crypto.memzero(backupAttachmentKey);
  }
}

/**
 * Decrypts and validates an encrypted backup container.
 * Rejects unsupported versions, malformed structures, wrong passwords, and tampered bytes.
 */
export async function importEncryptedVault(
  backupJson: string,
  password: string,
  crypto: SodiumCryptoProvider = cryptoProvider
): Promise<ImportedVaultResult> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(backupJson);
  } catch (err) {
    throw new ImportValidationFailedError('Malformed backup file: invalid JSON format', err);
  }

  const parseResult = ExportContainerSchema.safeParse(parsedJson);
  if (!parseResult.success) {
    throw new ImportValidationFailedError(
      `Invalid backup schema: ${parseResult.error.message}`,
      parseResult.error
    );
  }

  const container = parseResult.data;

  if (container.version > EXPORT_VERSION) {
    throw new UnsupportedVaultVersionError(container.version);
  }

  await crypto.init();

  const salt = crypto.fromBase64(container.kdf.salt);
  let exportKey: Uint8Array;
  try {
    exportKey = await deriveKeyInWorker({
      password,
      salt,
      params: container.kdf,
      fallbackCrypto: crypto,
    });
  } catch (err) {
    throw new AuthenticationFailedError('Failed to derive key from backup password', err);
  }

  const backupAttachmentKey = crypto.deriveSubkey({
    rootKey: exportKey,
    context: DOMAIN_CONTEXTS.BACKUP_ATTACHMENTS,
    length: 32,
    subkeyId: 3,
  });

  let decryptedJson: string;
  try {
    const nonce = crypto.fromBase64(container.nonce);
    const ciphertext = crypto.fromBase64(container.ciphertext);
    const aad = buildExportAad(container.format, container.version, container.exportedAt, container.kdf, crypto);
    let decryptedBytes: Uint8Array;
    try {
      decryptedBytes = crypto.aeadDecrypt({
        ciphertext,
        nonce,
        key: exportKey,
        aad,
      });
    } catch (aadErr) {
      if (container.version !== 1) {
        throw aadErr;
      }
      // Compatibility fallback for legacy v1 backups created before AAD binding
      decryptedBytes = crypto.aeadDecrypt({
        ciphertext,
        nonce,
        key: exportKey,
      });
    }
    try {
      decryptedJson = crypto.toString(decryptedBytes);
    } finally {
      crypto.memzero(decryptedBytes);
    }
  } catch (err) {
    crypto.memzero(exportKey);
    crypto.memzero(backupAttachmentKey);
    throw new VaultCorruptedError(
      'Failed to decrypt backup. Incorrect password or tampered backup file.',
      err
    );
  }

  let restoredAttachmentBlobs: RestoredAttachmentBlob[] | undefined = undefined;
  try {
    if (container.portableAttachments?.length) {
      restoredAttachmentBlobs = [];
      for (const att of container.portableAttachments) {
        const attAad = crypto.fromString(`aegis-export-att-v1|${att.id}`);
        const data = crypto.aeadDecrypt({
          ciphertext: base64ToUint8Array(att.ciphertext),
          nonce: base64ToUint8Array(att.nonce),
          key: backupAttachmentKey,
          aad: attAad,
        });
        restoredAttachmentBlobs.push({
          id: att.id,
          data,
          updatedAt: att.updatedAt,
        });
      }
    }
  } catch (err) {
    throw new VaultCorruptedError('Failed to decrypt bundled backup attachment.', err);
  } finally {
    crypto.memzero(exportKey);
    crypto.memzero(backupAttachmentKey);
  }

  const validatedDomain = validateDecryptedVault(decryptedJson);
  const result: ImportedVaultResult = {
    ...validatedDomain,
    ...(container.attachments?.length ? { bundledAttachments: container.attachments } : {}),
    ...(restoredAttachmentBlobs?.length ? { restoredAttachmentBlobs } : {}),
  };
  return result;
}
