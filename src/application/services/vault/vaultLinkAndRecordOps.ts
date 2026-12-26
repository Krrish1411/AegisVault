import { generateSecureId } from '@/lib/security/ids';
import { isInTrash } from '@/domain/organization/trash';
import { createEmergencyGrantPackage } from '@/domain/emergency/emergencyAccessEngine';
import type {
  DecryptedVaultDomain,
  EmergencyContact,
  VaultItemEnvelope,
  VaultRecord,
} from '@/domain/vault/types';
import type { SodiumCryptoProvider as CryptoProvider } from '@/security/crypto/SodiumCryptoProvider';
import type { VaultRepository } from '@/storage/ports/VaultRepository';

export function buildLinkItemsDomain(
  domain: DecryptedVaultDomain,
  sourceItemId: string,
  targetItemId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  const nextItems = domain.items.map((item) => {
    if (item.id === sourceItemId) {
      const existing = item.linkedItemIds ?? [];
      if (!existing.includes(targetItemId)) {
        return { ...item, linkedItemIds: [...existing, targetItemId], updatedAt: now };
      }
    }
    if (item.id === targetItemId) {
      const existing = item.linkedItemIds ?? [];
      if (!existing.includes(sourceItemId)) {
        return { ...item, linkedItemIds: [...existing, sourceItemId], updatedAt: now };
      }
    }
    return item;
  });
  return { ...domain, metadata: { ...domain.metadata, updatedAt: now }, items: nextItems };
}

export function buildUnlinkItemsDomain(
  domain: DecryptedVaultDomain,
  sourceItemId: string,
  targetItemId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  const nextItems = domain.items.map((item) => {
    if (item.id === sourceItemId) {
      return {
        ...item,
        linkedItemIds: item.linkedItemIds?.filter((id) => id !== targetItemId),
        updatedAt: now,
      };
    }
    if (item.id === targetItemId) {
      return {
        ...item,
        linkedItemIds: item.linkedItemIds?.filter((id) => id !== sourceItemId),
        updatedAt: now,
      };
    }
    return item;
  });
  return { ...domain, metadata: { ...domain.metadata, updatedAt: now }, items: nextItems };
}

export function getVaultRecordsFromDomain(domain: DecryptedVaultDomain | null): VaultRecord[] {
  if (!domain) return [];
  if (domain.vaults && domain.vaults.length > 0) return [...domain.vaults];
  return [
    {
      id: 'vault-personal',
      name: 'Personal Vault',
      description: 'Primary private vault for logins and personal records',
      color: '#12855a',
      isDefault: true,
      createdAt: domain.metadata.createdAt,
    },
  ];
}

export function buildRenamePrimaryDomain(
  domain: DecryptedVaultDomain,
  newName: string
): { nextDomain: DecryptedVaultDomain; trimmed: string } {
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('Vault name cannot be empty.');
  const now = new Date().toISOString();
  return {
    trimmed,
    nextDomain: {
      ...domain,
      metadata: { ...domain.metadata, name: trimmed, updatedAt: now },
    },
  };
}

export function buildRenameVaultRecordDomain(
  domain: DecryptedVaultDomain,
  vaultId: string,
  newName: string
): DecryptedVaultDomain {
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('Vault name cannot be empty.');
  const now = new Date().toISOString();
  const currentVaults = domain.vaults ?? getVaultRecordsFromDomain(domain);
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    vaults: currentVaults.map((v) => (v.id === vaultId ? { ...v, name: trimmed } : v)),
  };
}

export function buildReorderItemsDomain(
  domain: DecryptedVaultDomain,
  orderedIds: readonly string[]
): DecryptedVaultDomain {
  const orderMap = new Map<string, number>();
  orderedIds.forEach((id, idx) => orderMap.set(id, idx));
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    items: domain.items.map((item) => {
      const nextOrder = orderMap.get(item.id);
      return nextOrder === undefined ? item : { ...item, sortOrder: nextOrder, updatedAt: now };
    }),
  };
}

export function buildCreateVaultRecordDomain(
  domain: DecryptedVaultDomain,
  input: { name: string; description?: string; color?: string; icon?: string }
): { nextDomain: DecryptedVaultDomain; newVault: VaultRecord } {
  const now = new Date().toISOString();
  const newVault: VaultRecord = {
    id: generateSecureId('vault'),
    name: input.name.trim(),
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    color: input.color ?? '#6d4aff',
    icon: input.icon ?? 'shield',
    createdAt: now,
  };
  const currentVaults = domain.vaults ?? getVaultRecordsFromDomain(domain);
  return {
    newVault,
    nextDomain: {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      vaults: [...currentVaults, newVault],
    },
  };
}

export function buildDeleteVaultRecordDomain(
  domain: DecryptedVaultDomain,
  vaultId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  const currentVaults = domain.vaults ?? getVaultRecordsFromDomain(domain);
  const nextVaults = currentVaults.filter((v) => v.id !== vaultId);
  const defaultVaultId =
    nextVaults.find((v) => v.isDefault)?.id ?? nextVaults[0]?.id ?? 'vault-personal';
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    vaults: nextVaults,
    items: domain.items.map((item) =>
      item.vaultId === vaultId ? { ...item, vaultId: defaultVaultId, updatedAt: now } : item
    ),
  };
}

export async function buildClearAllItemsDomain(
  domain: DecryptedVaultDomain,
  repository: VaultRepository,
  vaultId?: string
): Promise<{ nextDomain: DecryptedVaultDomain; deletedCount: number }> {
  const now = new Date().toISOString();
  let nextItems: VaultItemEnvelope[];
  let deletedCount = 0;

  if (!vaultId || vaultId === 'all') {
    deletedCount = domain.items.length;
    nextItems = [];
    if (repository.deleteAttachment) {
      for (const att of domain.attachments) {
        try {
          await repository.deleteAttachment(att.id);
        } catch {
          // ignore
        }
      }
    }
  } else {
    nextItems = domain.items.filter((i) => {
      const matches = i.vaultId === vaultId || (!i.vaultId && vaultId === 'vault-personal');
      if (matches) deletedCount++;
      return !matches;
    });
  }

  return {
    deletedCount,
    nextDomain: {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      items: nextItems,
      attachments: !vaultId || vaultId === 'all' ? [] : domain.attachments,
    },
  };
}

export async function buildAddEmergencyContactDomain(
  domain: DecryptedVaultDomain,
  cryptoProvider: CryptoProvider,
  input: {
    name: string;
    email: string;
    relationship?: string | undefined;
    accessLevel: 'full' | 'selected';
    waitPeriodDays: number;
  },
  emergencyPin: string
): Promise<{ nextDomain: DecryptedVaultDomain; contact: EmergencyContact; grantJson: string }> {
  const now = new Date().toISOString();
  const itemsToGrant =
    input.accessLevel === 'selected'
      ? domain.items
          .filter(
            (i) =>
              [
                'bank_account',
                'credit_card',
                'identity',
                'insurance',
                'emergency_contact',
                'secure_note',
              ].includes(i.type) || i.favorite
          )
          .filter((i) => !isInTrash(i))
      : domain.items.filter((i) => !isInTrash(i));

  const contact: EmergencyContact = {
    id: generateSecureId('contact'),
    name: input.name.trim(),
    email: input.email.trim(),
    relationship: input.relationship?.trim(),
    accessLevel: input.accessLevel,
    waitPeriodDays: input.waitPeriodDays,
    status: 'active',
    createdAt: now,
  };

  const grantJson = await createEmergencyGrantPackage(
    itemsToGrant,
    contact,
    domain.metadata.name,
    emergencyPin,
    cryptoProvider
  );

  const contactWithGrant: EmergencyContact = { ...contact, grantData: grantJson };
  return {
    contact: contactWithGrant,
    grantJson,
    nextDomain: {
      ...domain,
      metadata: { ...domain.metadata, updatedAt: now },
      emergencyContacts: [...(domain.emergencyContacts ?? []), contactWithGrant],
    },
  };
}

export function buildDeleteEmergencyContactDomain(
  domain: DecryptedVaultDomain,
  contactId: string
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    emergencyContacts: (domain.emergencyContacts ?? []).filter((c) => c.id !== contactId),
  };
}

export function buildUpdateEmergencyContactStatusDomain(
  domain: DecryptedVaultDomain,
  contactId: string,
  status: EmergencyContact['status'],
  requestDate?: string | undefined
): DecryptedVaultDomain {
  const now = new Date().toISOString();
  return {
    ...domain,
    metadata: { ...domain.metadata, updatedAt: now },
    emergencyContacts: (domain.emergencyContacts ?? []).map((c): EmergencyContact =>
      c.id === contactId
        ? { ...c, status, requestDate: requestDate !== undefined ? requestDate : c.requestDate }
        : c
    ),
  };
}
