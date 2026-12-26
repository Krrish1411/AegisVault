import type { DecryptedVaultDomain, VaultItemEnvelope } from '@aegis/domain/vault/types';
import {
  detectSimpleCardBrand,
  getCategoryForType,
  ITEM_TYPE_LABELS,
  maskAadhaarNumber,
  type CategoryCounts,
  type UniversalItemSummary,
} from '../../components/types';

export const USAGE_MAP_KEY = 'aegis_ext_usage_map_v1';
export const PENDING_IDS_KEY = 'aegis_ext_pending_ids_v1';

export function computeCategoryCounts(items: readonly VaultItemEnvelope[]): CategoryCounts {
  const counts: CategoryCounts = {
    all: 0,
    favorites: 0,
    passwords: 0,
    banking: 0,
    cards: 0,
    identity: 0,
    notes: 0,
    developer: 0,
  };
  for (const item of items) {
    if (item.archived) continue;
    counts.all++;
    if (item.favorite) counts.favorites++;
    const bucket = getCategoryForType(item.type);
    counts[bucket]++;
  }
  return counts;
}

export function summarizeUniversalItem(
  item: VaultItemEnvelope,
  usageMap: Record<string, string>
): UniversalItemSummary {
  const p = (item.payload ?? {}) as Record<string, unknown>;
  const category = getCategoryForType(item.type);
  const urls = Array.isArray(p.urls) ? (p.urls as string[]) : [];
  const str = (k: string) => (typeof p[k] === 'string' ? (p[k] as string).trim() : '');
  const rawCard = str('cardNumber').replace(/\s+/g, '');
  const cardLast4 = rawCard.length >= 4 ? rawCard.slice(-4) : undefined;
  const cardBrand = rawCard ? detectSimpleCardBrand(rawCard) : undefined;
  const bankName = str('bankName') || undefined;

  let subtitle = '';
  if (category === 'passwords') {
    subtitle = str('username') || urls[0] || 'No username';
  } else if (category === 'banking') {
    if (item.type === 'upi' || item.type === 'upi_pin') {
      subtitle = str('upiId') || str('bankName') || 'UPI';
    } else if (item.type === 'bank_login') {
      subtitle = str('username') || str('customerId') || bankName || 'NetBanking';
    } else {
      const acct = str('accountNumber').replace(/\s+/g, '');
      subtitle = bankName
        ? acct.length >= 4
          ? `${bankName} ••••${acct.slice(-4)}`
          : bankName
        : str('accountHolderName') || 'Banking';
    }
  } else if (category === 'cards') {
    subtitle = cardLast4
      ? `${cardBrand ?? 'CARD'} •••• ${cardLast4}`
      : str('cardholderName') || 'Payment card';
  } else if (category === 'identity') {
    if (item.type === 'aadhaar' && str('aadhaarNumber')) {
      subtitle = maskAadhaarNumber(str('aadhaarNumber'));
    } else if (item.type === 'pan' && str('panNumber')) {
      subtitle = str('panNumber').toUpperCase();
    } else if (item.type === 'passport' && str('passportNumber')) {
      subtitle = str('passportNumber').toUpperCase();
    } else {
      subtitle =
        str('fullName') ||
        str('email') ||
        str('policyNumber') ||
        str('city') ||
        ITEM_TYPE_LABELS[item.type] ||
        'Identity';
    }
  } else if (category === 'notes') {
    const body = str('content') || str('note') || str('notes');
    subtitle = body.slice(0, 54).replace(/\s+/g, ' ') || 'Secure note';
  } else {
    subtitle =
      str('serviceName') ||
      str('blockchain') ||
      str('endpoint') ||
      str('keyType') ||
      ITEM_TYPE_LABELS[item.type] ||
      'Secret';
  }

  return {
    id: item.id,
    type: item.type,
    category,
    title: item.title,
    subtitle,
    badge: ITEM_TYPE_LABELS[item.type] ?? item.type,
    favorite: Boolean(item.favorite),
    hasTotp: Boolean(str('totpSecret') || (item.type === 'totp' && str('secret'))),
    urls,
    lastUsedAt: usageMap[item.id] ?? null,
    updatedAt: item.updatedAt,
    cardBrand,
    cardLast4,
    bankName,
  };
}

export async function getUsageMap(): Promise<Record<string, string>> {
  const res = await browser.storage.local.get(USAGE_MAP_KEY);
  const raw = res[USAGE_MAP_KEY];
  return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {};
}

export async function recordItemUsage(id: string): Promise<void> {
  const map = await getUsageMap();
  map[id] = new Date().toISOString();
  await browser.storage.local.set({ [USAGE_MAP_KEY]: map });
}

export async function getPendingIds(): Promise<string[]> {
  const stored = await browser.storage.local.get(PENDING_IDS_KEY);
  const ids = stored[PENDING_IDS_KEY];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/** Logins added here that a newer backup doesn't have yet. They must survive an update. */
export function keepPendingItems(
  incoming: DecryptedVaultDomain,
  current: DecryptedVaultDomain | null,
  pendingIds: readonly string[]
): { domain: DecryptedVaultDomain; stillPending: string[] } {
  const known = new Set(incoming.items.map((i) => i.id));
  const kept = (current?.items ?? []).filter((i) => pendingIds.includes(i.id) && !known.has(i.id));
  return {
    domain: kept.length > 0 ? { ...incoming, items: [...incoming.items, ...kept] } : incoming,
    stillPending: kept.map((i) => i.id),
  };
}
