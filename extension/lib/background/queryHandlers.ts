import type { CardPayload, DecryptedVaultDomain, LoginPayload } from '@aegis/domain/vault/types';
import {
  getCategoryForType,
  type SortMode,
  type UniversalItemSummary,
  type VaultCategory,
} from '../../components/types';
import { doesUrlMatchOrigin, getRegistrableDomain, isAllowedAutofillOrigin } from '../domainMatch';
import { computeCategoryCounts, getUsageMap, summarizeUniversalItem } from './itemSummaries';
import type { ExtensionLoginSummary } from './messages';
import {
  DOMAIN_HASH_INDEX_KEY,
  DOMAIN_SALT_KEY,
  hashDomain,
  normalizeDomainHost,
} from './sessionAndDomainIndex';

export async function handleListItems(
  domain: DecryptedVaultDomain,
  category: VaultCategory,
  query?: string,
  sort: SortMode = 'recent',
  rawLimit?: number
) {
  const usageMap = await getUsageMap();
  const q = (query ?? '').trim().toLowerCase();
  const limit = Math.min(500, Math.max(25, rawLimit ?? 80));
  const matches: UniversalItemSummary[] = [];

  for (const item of domain.items) {
    if (item.archived) continue;
    const bucket = getCategoryForType(item.type);
    if (category === 'favorites' && !item.favorite) continue;
    if (category !== 'all' && category !== 'favorites' && category !== 'dashboard' && bucket !== category) {
      continue;
    }
    if (q) {
      const p = (item.payload ?? {}) as Record<string, unknown>;
      const acct = typeof p.accountNumber === 'string' ? p.accountNumber.slice(-4) : '';
      const cardLast = typeof p.cardNumber === 'string' ? p.cardNumber.replace(/\s+/g, '').slice(-4) : '';
      const haystack = [
        item.title,
        item.type,
        ...(item.tags ?? []),
        typeof p.username === 'string' ? p.username : '',
        typeof p.bankName === 'string' ? p.bankName : '',
        typeof p.upiId === 'string' ? p.upiId : '',
        typeof p.cardholderName === 'string' ? p.cardholderName : '',
        typeof p.panNumber === 'string' ? p.panNumber : '',
        typeof p.passportNumber === 'string' ? p.passportNumber : '',
        typeof p.notes === 'string' ? p.notes : '',
        acct,
        cardLast,
        ...(Array.isArray(p.urls) ? (p.urls as string[]) : []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }
    matches.push(summarizeUniversalItem(item, usageMap));
  }

  matches.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    const aTime = a.lastUsedAt ?? '';
    const bTime = b.lastUsedAt ?? '';
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return {
    ok: true as const,
    results: matches.slice(0, limit),
    matchCount: matches.length,
    counts: computeCategoryCounts(domain.items),
  };
}

export async function handleGetFullItem(domain: DecryptedVaultDomain, id: string) {
  const item = domain.items.find((i) => i.id === id && !i.archived);
  if (!item) return { ok: false as const, error: 'Item not found' };
  const usageMap = await getUsageMap();
  return {
    ok: true as const,
    item: {
      id: item.id,
      type: item.type,
      category: getCategoryForType(item.type),
      title: item.title,
      favorite: Boolean(item.favorite),
      tags: item.tags ?? [],
      payload: (item.payload ?? {}) as Record<string, unknown>,
      passwordHistory: item.passwordHistory ?? [],
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      lastUsedAt: usageMap[item.id] ?? null,
    },
  };
}

export async function handleSearchLogins(
  domain: DecryptedVaultDomain,
  loginTypes: ReadonlySet<string>,
  query: string,
  filter: 'all' | 'favorites' | 'totp' | 'logins' = 'all',
  rawLimit?: number
) {
  const usageMap = await getUsageMap();
  const q = query.trim().toLowerCase();
  const limit = Math.min(500, Math.max(25, rawLimit ?? 25));
  const filtered: ExtensionLoginSummary[] = [];
  let totalCount = 0;

  for (const item of domain.items) {
    if (item.archived || !loginTypes.has(item.type)) continue;
    totalCount++;
    const payload = (item.payload ?? {}) as Partial<LoginPayload>;
    const hasTotp = Boolean(payload.totpSecret);
    if (filter === 'favorites' && !item.favorite) continue;
    if (filter === 'totp' && !hasTotp) continue;
    const username = payload.username ?? '';
    const urls = payload.urls ?? [];
    if (
      !q ||
      item.title.toLowerCase().includes(q) ||
      username.toLowerCase().includes(q) ||
      urls.some((u) => u.toLowerCase().includes(q))
    ) {
      filtered.push({
        id: item.id,
        title: item.title,
        username,
        hasTotp,
        favorite: Boolean(item.favorite),
        urls,
        lastUsedAt: usageMap[item.id] ?? null,
        updatedAt: item.updatedAt,
      });
    }
  }

  filtered.sort((a, b) => {
    if (Boolean(a.favorite) !== Boolean(b.favorite)) return a.favorite ? -1 : 1;
    const aTime = a.lastUsedAt ?? '';
    const bTime = b.lastUsedAt ?? '';
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.title.localeCompare(b.title);
  });

  return {
    ok: true as const,
    results: filtered.slice(0, limit),
    totalCount,
    matchCount: filtered.length,
  };
}

export async function handleGetItemDetail(domain: DecryptedVaultDomain, id: string) {
  const item = domain.items.find((i) => i.id === id && !i.archived);
  if (!item) return { ok: false as const, error: 'Item not found' };
  const usageMap = await getUsageMap();
  const p = (item.payload ?? {}) as Partial<LoginPayload & CardPayload & { content?: string; note?: string }>;
  return {
    ok: true as const,
    item: {
      id: item.id,
      type: item.type,
      title: item.title,
      favorite: Boolean(item.favorite),
      updatedAt: item.updatedAt,
      lastUsedAt: usageMap[item.id] ?? null,
      username: p.username,
      password: p.password,
      urls: p.urls ?? [],
      totpSecret: p.totpSecret,
      notes: p.notes,
      cardholderName: p.cardholderName,
      cardNumber: p.cardNumber,
      expiryMonth: p.expiryMonth,
      expiryYear: p.expiryYear,
      cvv: p.cvv,
      pin: p.pin,
      noteContent: p.content ?? p.note ?? p.notes,
    },
  };
}

export function handleListOtherItems(
  domain: DecryptedVaultDomain,
  category: 'cards' | 'notes',
  targetSet: ReadonlySet<string>,
  query?: string
) {
  const q = (query ?? '').trim().toLowerCase();
  const results = domain.items
    .filter((i) => !i.archived && targetSet.has(i.type))
    .map((item) => {
      const p = (item.payload ?? {}) as Partial<
        CardPayload & { content?: string; note?: string; notes?: string }
      >;
      const rawNum = (p.cardNumber ?? '').replace(/\s+/g, '');
      const subtitle =
        category === 'cards'
          ? rawNum.length >= 4
            ? `•••• ${rawNum.slice(-4)}`
            : p.cardholderName || 'Payment card'
          : (p.content ?? p.note ?? p.notes ?? '').slice(0, 48) || 'Secure note';
      return {
        id: item.id,
        type: item.type,
        title: item.title,
        subtitle,
        favorite: Boolean(item.favorite),
        updatedAt: item.updatedAt,
      };
    })
    .filter((i) => !q || i.title.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q));
  return { ok: true as const, results };
}

export async function handleHasMatchForOrigin(
  domain: DecryptedVaultDomain | null,
  hasPin: boolean,
  sender?: { url?: string; frameId?: number; tab?: { url?: string } }
) {
  const rawUrl = sender?.url;
  if (!rawUrl) return { ok: true as const, hasMatch: false };
  if (sender?.frameId && sender?.tab?.url) {
    try {
      if (new URL(rawUrl).origin !== new URL(sender.tab.url).origin) {
        return { ok: true as const, hasMatch: false };
      }
    } catch {
      return { ok: true as const, hasMatch: false };
    }
  }
  const origin = new URL(rawUrl).origin;
  if (!isAllowedAutofillOrigin(origin)) return { ok: true as const, hasMatch: false };
  if (domain) {
    const hasMatch = domain.items.some((item) => {
      if (item.archived) return false;
      if (
        item.type !== 'login' &&
        item.type !== 'email' &&
        item.type !== 'application' &&
        item.type !== 'bank_login'
      ) {
        return false;
      }
      const urls = ((item.payload ?? {}) as Partial<LoginPayload>).urls ?? [];
      return urls.some((u) => doesUrlMatchOrigin(u, origin));
    });
    return { ok: true as const, hasMatch, isUnlocked: true, hasPin };
  }
  const host = normalizeDomainHost(origin);
  if (!host) return { ok: true as const, hasMatch: false, isUnlocked: false, hasPin };
  const data = await browser.storage.local.get([DOMAIN_SALT_KEY, DOMAIN_HASH_INDEX_KEY]);
  const salt = data[DOMAIN_SALT_KEY];
  const hashes = (data[DOMAIN_HASH_INDEX_KEY] as string[] | undefined) ?? [];
  if (typeof salt !== 'string' || hashes.length === 0) {
    return { ok: true as const, hasMatch: false, isUnlocked: false, hasPin };
  }
  const h = await hashDomain(salt, host);
  const rootDomain = getRegistrableDomain(host);
  const rootH = rootDomain && rootDomain !== host ? await hashDomain(salt, rootDomain) : null;
  const hasMatch = hashes.includes(h) || (rootH !== null && hashes.includes(rootH));
  return { ok: true as const, hasMatch, isUnlocked: false, hasPin };
}

export async function handleGetMatches(
  domain: DecryptedVaultDomain,
  loginTypes: ReadonlySet<string>,
  effectiveOrigin: string
) {
  const usageMap = await getUsageMap();
  const matches: ExtensionLoginSummary[] = [];
  for (const item of domain.items) {
    if (item.archived || !loginTypes.has(item.type)) continue;
    const payload = (item.payload ?? {}) as Partial<LoginPayload>;
    const urls = payload.urls ?? [];
    if (urls.some((u) => doesUrlMatchOrigin(u, effectiveOrigin))) {
      matches.push({
        id: item.id,
        title: item.title,
        username: payload.username ?? '',
        hasTotp: Boolean(payload.totpSecret),
        favorite: Boolean(item.favorite),
        urls,
        lastUsedAt: usageMap[item.id] ?? null,
        updatedAt: item.updatedAt,
      });
    }
  }
  return { ok: true as const, matches };
}
