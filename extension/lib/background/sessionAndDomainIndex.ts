import type { DecryptedVaultDomain, LoginPayload, ThemeMode } from '@aegis/domain/vault/types';
import type { PaletteMode } from '../../components/types';
import { getRegistrableDomain, isAllowedAutofillOrigin } from '../domainMatch';

export type LockMode = '5m' | '10m' | 'every_fill';

export const DOMAIN_HASH_INDEX_KEY = 'aegis_ext_domain_hashes_v1';
export const DOMAIN_SALT_KEY = 'aegis_ext_domain_salt_v1';

const ramSessionFallback = new Map<string, unknown>();

export function normalizePaletteMode(raw: unknown): PaletteMode | null {
  if (raw === 'luma' || raw === 'proton') return raw;
  return null;
}

export function normalizeThemeMode(raw: unknown): ThemeMode | null {
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  return null;
}

export function normalizeLockMode(raw: unknown): LockMode | null {
  if (raw === '5m' || raw === '5min') return '5m';
  if (raw === '10m' || raw === '10min') return '10m';
  if (raw === 'every_fill') return 'every_fill';
  return null;
}

export function isExtensionPageSender(sender?: { url?: string }): boolean {
  const extBase = browser.runtime.getURL('');
  return Boolean(sender?.url && sender.url.startsWith(extBase));
}

export function getEffectiveContentOrigin(
  sender?: { url?: string; frameId?: number; tab?: { url?: string } }
): string | null {
  if (!sender?.url) return null;
  try {
    const senderOrigin = new URL(sender.url).origin;
    if (sender.frameId && sender.tab?.url) {
      const tabOrigin = new URL(sender.tab.url).origin;
      if (senderOrigin !== tabOrigin) return null;
    }
    return isAllowedAutofillOrigin(senderOrigin) ? senderOrigin : null;
  } catch {
    return null;
  }
}

export function normalizeDomainHost(urlOrOrigin: string): string | null {
  try {
    const trimmed = urlOrOrigin.trim();
    if (!trimmed) return null;
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withScheme);
    if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
      return null;
    }
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export async function getOrCreateDomainSalt(): Promise<string> {
  const stored = await browser.storage.local.get(DOMAIN_SALT_KEY);
  const existing = stored[DOMAIN_SALT_KEY];
  if (typeof existing === 'string' && existing.length >= 16) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const salt = btoa(String.fromCharCode(...bytes));
  await browser.storage.local.set({ [DOMAIN_SALT_KEY]: salt });
  return salt;
}

export async function hashDomain(salt: string, host: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${host}`);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function rebuildDomainHashIndex(domain: DecryptedVaultDomain): Promise<void> {
  const salt = await getOrCreateDomainSalt();
  const hashes = new Set<string>();
  for (const item of domain.items) {
    if (item.archived) continue;
    if (
      item.type !== 'login' &&
      item.type !== 'email' &&
      item.type !== 'application' &&
      item.type !== 'bank_login'
    ) {
      continue;
    }
    const payload = (item.payload ?? {}) as Partial<LoginPayload>;
    for (const rawUrl of payload.urls ?? []) {
      const host = normalizeDomainHost(rawUrl);
      if (!host) continue;
      hashes.add(await hashDomain(salt, host));
      const rootDomain = getRegistrableDomain(host);
      if (rootDomain && rootDomain !== host) {
        hashes.add(await hashDomain(salt, rootDomain));
      }
    }
  }
  await browser.storage.local.set({ [DOMAIN_HASH_INDEX_KEY]: Array.from(hashes) });
}

export async function sessionGet<T>(key: string): Promise<T | undefined> {
  const sess = (
    browser.storage as unknown as {
      session?: { get: (k: string) => Promise<Record<string, unknown>> };
    }
  ).session;
  if (sess) {
    const res = await sess.get(key);
    return res[key] as T | undefined;
  }
  return ramSessionFallback.get(key) as T | undefined;
}

export async function sessionSet(key: string, value: unknown): Promise<void> {
  const sess = (
    browser.storage as unknown as {
      session?: { set: (o: Record<string, unknown>) => Promise<void> };
    }
  ).session;
  if (sess) {
    await sess.set({ [key]: value });
    return;
  }
  ramSessionFallback.set(key, value);
}

export async function sessionRemove(keys: string[]): Promise<void> {
  const sess = (
    browser.storage as unknown as {
      session?: { remove: (k: string[]) => Promise<void> };
    }
  ).session;
  if (sess) {
    await sess.remove(keys);
    return;
  }
  for (const k of keys) ramSessionFallback.delete(k);
}
