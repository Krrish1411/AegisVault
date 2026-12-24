import type { DecryptedVaultDomain } from '@/domain/vault/types';

/** Swaps attachment ids everywhere in the vault. Only whole string values are replaced. */
export function remapAttachmentIds(
  domain: DecryptedVaultDomain,
  idMap: ReadonlyMap<string, string>
): DecryptedVaultDomain {
  if (idMap.size === 0) return domain;
  const swap = (value: unknown): unknown => {
    if (typeof value === 'string') return idMap.get(value) ?? value;
    if (Array.isArray(value)) return value.map(swap);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v)]));
    }
    return value;
  };
  return {
    ...domain,
    items: domain.items.map((item) => swap(item) as typeof item),
    attachments: domain.attachments.map((att) => ({ ...att, id: idMap.get(att.id) ?? att.id })),
  };
}
