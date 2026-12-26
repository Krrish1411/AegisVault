import { DEFAULT_VAULT_SETTINGS } from '@/domain/vault/types';
import { DEMO_FOLDERS, generateDemoVaultItems } from '@/domain/demo/demoVaultData';
import { ValidationError, VaultItemNotFoundError } from '@/lib/errors/VaultError';
import type {
  DecryptedVaultDomain,
  LoginPayload,
  VaultItemEnvelope,
} from '@/domain/vault/types';

export function buildDemoVaultDomain(): DecryptedVaultDomain {
  const now = new Date().toISOString();
  return {
    metadata: {
      id: 'demo-ephemeral-vault',
      name: 'Demo Vault (Read & Explore)',
      createdAt: now,
      updatedAt: now,
      formatVersion: 1,
      cryptoProfile: 'aegis-v1',
    },
    settings: { ...DEFAULT_VAULT_SETTINGS },
    vaults: [
      {
        id: 'vault-personal',
        name: 'Personal Vault',
        description: 'Personal credentials, Indian banking & cards',
        icon: 'shield',
        color: '#0ea5e9',
        isDefault: true,
        createdAt: now,
      },
      {
        id: 'vault-work',
        name: 'Work & Dev',
        description: 'Developer SSH keys, GitHub & API tokens',
        icon: 'briefcase',
        color: '#6d4aff',
        createdAt: now,
      },
    ],
    items: generateDemoVaultItems(),
    folders: DEMO_FOLDERS.map((f) => ({ ...f })),
    attachments: [],
    auditEvents: [],
  };
}

export function buildRestorePasswordHistoryItem(
  domain: DecryptedVaultDomain,
  itemId: string,
  historyEntryId: string
): VaultItemEnvelope {
  const item = domain.items.find((i) => i.id === itemId);
  if (!item) throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);

  const payload = item.payload as Partial<LoginPayload>;
  const history = item.passwordHistory ?? [];
  const entry = history.find((h) => h.id === historyEntryId);
  if (!entry) throw new ValidationError('Password history entry not found');

  const currentPassword = payload.password;
  const now = new Date().toISOString();
  const nextHistory = [
    ...(currentPassword
      ? [{ id: `hist-${Date.now()}`, password: currentPassword, archivedAt: now }]
      : []),
    ...history.filter((h) => h.id !== historyEntryId),
  ].slice(0, 10);

  return {
    ...item,
    payload: { ...payload, password: entry.password },
    passwordHistory: nextHistory,
  };
}

export function buildDeletePasswordHistoryItem(
  domain: DecryptedVaultDomain,
  itemId: string,
  historyEntryId: string
): VaultItemEnvelope {
  const item = domain.items.find((i) => i.id === itemId);
  if (!item) throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
  return {
    ...item,
    passwordHistory: (item.passwordHistory ?? []).filter((h) => h.id !== historyEntryId),
  };
}

export function buildClearPasswordHistoryItem(
  domain: DecryptedVaultDomain,
  itemId: string
): VaultItemEnvelope {
  const item = domain.items.find((i) => i.id === itemId);
  if (!item) throw new VaultItemNotFoundError(`Item with id ${itemId} not found`);
  return { ...item, passwordHistory: [] };
}
