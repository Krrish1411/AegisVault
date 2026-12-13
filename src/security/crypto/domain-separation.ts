/**
 * 8-byte domain separation contexts for libsodium crypto_kdf_derive_from_key.
 * Prevents cross-purpose key reuse across vault payload, wrapping, attachments, and backups.
 */
export const DOMAIN_CONTEXTS = {
  VAULT_ENCRYPTION: 'AEGISVLT',
  KEY_WRAP: 'AEGISKEY',
  RECOVERY_WRAP: 'AEGISREC',
  ATTACHMENT_ENCRYPTION: 'AEGISATT',
  BACKUP_ATTACHMENTS: 'AEGISBKP',
  SEARCH_TOKEN: 'AEGISSRC',
} as const;

export type DomainContext = typeof DOMAIN_CONTEXTS[keyof typeof DOMAIN_CONTEXTS];
