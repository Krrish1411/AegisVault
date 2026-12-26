import { cryptoProvider } from '@aegis/security/crypto/SodiumCryptoProvider';
import type { EncryptedVaultContainer } from '@aegis/security/crypto/types';
import { exportEncryptedVault, importEncryptedVault } from '@aegis/security/export/vaultExport';
import { generateSecureId } from '@aegis/lib/security/ids';
import { generateTotp } from '@aegis/domain/totp/totpEngine';
import { generatePassword } from '@aegis/domain/generator/secretGenerator';
import { detectExternalFormat, importExternalPasswordFile } from '@aegis/domain/migration/externalImporters';
import {
  DEFAULT_VAULT_SETTINGS,
  type CardPayload,
  type DecryptedVaultDomain,
  type LoginPayload,
  type PasswordHistoryEntry,
  type ThemeMode,
  type VaultItemEnvelope,
  type VaultItemType,
} from '@aegis/domain/vault/types';
import {
  detectSimpleCardBrand,
  getCategoryForType,
  ITEM_TYPE_LABELS,
  maskAadhaarNumber,
  type CategoryCounts,
  type PaletteMode,
  type SortMode,
  type UniversalItemSummary,
  type VaultCategory,
} from '../components/types';
import { sha256Hex } from '../lib/clipboardHash';
import { doesUrlMatchOrigin, getRegistrableDomain, isAllowedAutofillOrigin } from '../lib/domainMatch';

import { createEncryptedVault, decryptVaultPayloadWithKey, reencryptVaultPayload, unlockEncryptedVault } from '@aegis/security/crypto/vaultCrypto';
import { FORMAT_VERSION, CRYPTO_PROFILE } from '@aegis/security/serialization/vaultSerializer';
const PIN_KDF_PARAMS = { algorithm: 'argon2id' as const, memoryCost: 67108864, timeCost: 3, parallelism: 1 };
const VAULT_STORAGE_KEY = 'aegis_ext_encrypted_vault_v1';
const AUTO_LOCK_ALARM = 'aegis_ext_auto_lock';
const CLIPBOARD_ALARM = 'aegis_ext_clear_clipboard';
const CLIPBOARD_HASH_KEY = 'aegis_ext_clipboard_hash_v1';
const CLIPBOARD_CLEAR_MS = 30_000; // Chrome's shortest alarm
const LOCK_MODE_STORAGE_KEY = 'aegis_ext_lock_mode_v1';
const THEME_STORAGE_KEY = 'aegis_ext_theme_v1';
const PALETTE_STORAGE_KEY = 'aegis_ext_palette_v1';
const USAGE_MAP_KEY = 'aegis_ext_usage_map_v1';
const CARD_TYPES: ReadonlySet<string> = new Set(['credit_card', 'debit_card']);
const NOTE_TYPES: ReadonlySet<string> = new Set(['secure_note']);
type LockMode = '5m' | '10m' | 'every_fill';
let currentLockMode: LockMode = '5m';
let currentTheme: ThemeMode = 'dark';
let currentPalette: PaletteMode = 'luma';
const DEFAULT_AUTO_LOCK_MINUTES = 10;

function normalizePaletteMode(raw: unknown): PaletteMode | null {
  if (raw === 'luma' || raw === 'proton') return raw;
  return null;
}

function computeCategoryCounts(items: readonly VaultItemEnvelope[]): CategoryCounts {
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

function summarizeUniversalItem(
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
      subtitle = str('fullName') || str('email') || str('policyNumber') || str('city') || ITEM_TYPE_LABELS[item.type] || 'Identity';
    }
  } else if (category === 'notes') {
    const body = str('content') || str('note') || str('notes');
    subtitle = body.slice(0, 54).replace(/\s+/g, ' ') || 'Secure note';
  } else {
    subtitle = str('serviceName') || str('blockchain') || str('endpoint') || str('keyType') || ITEM_TYPE_LABELS[item.type] || 'Secret';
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

function normalizeThemeMode(raw: unknown): ThemeMode | null {
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  return null;
}

async function getUsageMap(): Promise<Record<string, string>> {
  const res = await browser.storage.local.get(USAGE_MAP_KEY);
  const raw = res[USAGE_MAP_KEY];
  return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {};
}

async function recordItemUsage(id: string): Promise<void> {
  const map = await getUsageMap();
  map[id] = new Date().toISOString();
  await browser.storage.local.set({ [USAGE_MAP_KEY]: map });
}

function normalizeLockMode(raw: unknown): LockMode | null {
  if (raw === '5m' || raw === '5min') return '5m';
  if (raw === '10m' || raw === '10min') return '10m';
  if (raw === 'every_fill') return 'every_fill';
  return null;
}
const DOMAIN_HASH_INDEX_KEY = 'aegis_ext_domain_hashes_v1';
const DOMAIN_SALT_KEY = 'aegis_ext_domain_salt_v1';
const PIN_SESSION_KEY = 'aegis_ext_pin_wrap_v1';
const PIN_ATTEMPTS_KEY = 'aegis_ext_pin_attempts_v1';
const PENDING_IDS_KEY = 'aegis_ext_pending_ids_v1';
const PENDING_CAPTURE_KEY = 'aegis_ext_pending_capture_v1';
const PENDING_CAPTURE_TTL_MS = 15_000;
const SESSION_KEY = 'aegis_ext_unlocked_session_v1';
const MAX_PIN_ATTEMPTS = 5;
const LOGIN_TYPES: ReadonlySet<string> = new Set(['login', 'email', 'application', 'bank_login']);
const PIN_DELAYS_MS = [0, 1000, 2000, 5000, 10000];

const ramSessionFallback = new Map<string, unknown>();
let pinLockoutUntil = 0;

function isExtensionPageSender(sender?: { url?: string }): boolean {
  const extBase = browser.runtime.getURL('');
  return Boolean(sender?.url && sender.url.startsWith(extBase));
}

function getEffectiveContentOrigin(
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

function normalizeDomainHost(urlOrOrigin: string): string | null {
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

async function getOrCreateDomainSalt(): Promise<string> {
  const stored = await browser.storage.local.get(DOMAIN_SALT_KEY);
  const existing = stored[DOMAIN_SALT_KEY];
  if (typeof existing === 'string' && existing.length >= 16) return existing;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const salt = btoa(String.fromCharCode(...bytes));
  await browser.storage.local.set({ [DOMAIN_SALT_KEY]: salt });
  return salt;
}

async function hashDomain(salt: string, host: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${host}`);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function rebuildDomainHashIndex(domain: DecryptedVaultDomain): Promise<void> {
  const salt = await getOrCreateDomainSalt();
  const hashes = new Set<string>();
  for (const item of domain.items) {
    if (item.archived) continue;
    if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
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

async function sessionGet<T>(key: string): Promise<T | undefined> {
  const sess = (browser.storage as unknown as { session?: { get: (k: string) => Promise<Record<string, unknown>> } }).session;
  if (sess) {
    const res = await sess.get(key);
    return res[key] as T | undefined;
  }
  return ramSessionFallback.get(key) as T | undefined;
}

async function sessionSet(key: string, value: unknown): Promise<void> {
  const sess = (browser.storage as unknown as { session?: { set: (o: Record<string, unknown>) => Promise<void> } }).session;
  if (sess) {
    await sess.set({ [key]: value });
    return;
  }
  ramSessionFallback.set(key, value);
}

async function sessionRemove(keys: string[]): Promise<void> {
  const sess = (browser.storage as unknown as { session?: { remove: (k: string[]) => Promise<void> } }).session;
  if (sess) {
    await sess.remove(keys);
    return;
  }
  for (const k of keys) ramSessionFallback.delete(k);
}

interface UnlockedSession {
  readonly keyB64: string;
  readonly lockAt: number;
}

// The decrypted vault lives only in these variables. Chrome stops an idle worker after about
// 30 seconds and wipes them, so the vault key alone is also kept in storage.session: that area is
// RAM-only, closed to content scripts, and emptied when the browser closes. Never use storage.local.
let inMemoryVaultKey: Uint8Array | null = null;
let inMemoryDomain: DecryptedVaultDomain | null = null;
let savedLockAt = 0;
let lockGeneration = 0;
let restoring: Promise<void> | null = null;

function autoLockMs(): number {
  return (currentLockMode === '5m' ? 5 : DEFAULT_AUTO_LOCK_MINUTES) * 60_000;
}

async function lockVault(): Promise<void> {
  lockGeneration++;
  if (inMemoryVaultKey) {
    cryptoProvider.memzero(inMemoryVaultKey);
    inMemoryVaultKey = null;
  }
  inMemoryDomain = null;
  savedLockAt = 0;
  void browser.alarms.clear(AUTO_LOCK_ALARM);
  await sessionRemove([SESSION_KEY]);
}

async function openSession(vaultKey: Uint8Array, domain: DecryptedVaultDomain): Promise<void> {
  await lockVault();
  inMemoryVaultKey = vaultKey;
  inMemoryDomain = domain;
  await resetAutoLockAlarm();
}

/** Moves the auto-lock time forward. The popup asks every second, so small moves are skipped. */
async function resetAutoLockAlarm(force = false): Promise<void> {
  if (!inMemoryVaultKey) return;
  const lockAt = Date.now() + autoLockMs();
  if (!force && savedLockAt !== 0 && Math.abs(lockAt - savedLockAt) < 15_000) return;
  savedLockAt = lockAt;
  await sessionSet(SESSION_KEY, {
    keyB64: cryptoProvider.toBase64(inMemoryVaultKey),
    lockAt,
  } satisfies UnlockedSession);
  browser.alarms.create(AUTO_LOCK_ALARM, { when: lockAt });
}

/** After a worker restart: reopen the vault if its auto-lock time hasn't passed. */
async function restoreSession(): Promise<void> {
  if (inMemoryVaultKey && inMemoryDomain) {
    if (savedLockAt !== 0 && Date.now() >= savedLockAt) await lockVault();
    return;
  }
  restoring ??= (async () => {
    const generation = lockGeneration;
    const session = await sessionGet<UnlockedSession>(SESSION_KEY);
    if (!session) return;
    if (Date.now() >= session.lockAt) {
      await lockVault();
      return;
    }
    await cryptoProvider.init();
    const vaultKey = cryptoProvider.fromBase64(session.keyB64);
    try {
      const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
      const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
      if (!container) throw new Error('No vault');
      const domain = await decryptVaultPayloadWithKey(container, vaultKey, cryptoProvider);
      if (generation !== lockGeneration) {
        cryptoProvider.memzero(vaultKey); // it was locked while this was opening
        return;
      }
      inMemoryVaultKey = vaultKey;
      inMemoryDomain = domain;
      savedLockAt = session.lockAt;
    } catch {
      cryptoProvider.memzero(vaultKey);
      await lockVault();
    }
  })().finally(() => {
    restoring = null;
  });
  await restoring;
}

async function getPendingIds(): Promise<string[]> {
  const stored = await browser.storage.local.get(PENDING_IDS_KEY);
  const ids = stored[PENDING_IDS_KEY];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/** Logins added here that a newer backup doesn't have yet. They must survive an update. */
function keepPendingItems(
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

/** Keeps a hash of what was copied, never the value, and clears after 30 seconds. */
async function scheduleClipboardClear(value: string): Promise<void> {
  await sessionSet(CLIPBOARD_HASH_KEY, await sha256Hex(value));
  browser.alarms.create(CLIPBOARD_ALARM, { when: Date.now() + CLIPBOARD_CLEAR_MS });
}

async function clearClipboardIfOurs(): Promise<void> {
  const hash = await sessionGet<string>(CLIPBOARD_HASH_KEY);
  if (!hash) return;
  await sessionRemove([CLIPBOARD_HASH_KEY]);

  const offscreen = (globalThis as unknown as {
    chrome?: {
      offscreen?: {
        createDocument: (o: { url: string; reasons: string[]; justification: string }) => Promise<void>;
        closeDocument: () => Promise<void>;
      };
    };
  }).chrome?.offscreen;

  if (offscreen) {
    await offscreen
      .createDocument({
        url: 'offscreen.html',
        reasons: ['CLIPBOARD'],
        justification: 'Clear a copied password from the clipboard after 30 seconds',
      })
      .catch(() => undefined); // already open
    try {
      await browser.runtime.sendMessage({ type: 'OFFSCREEN_CLEAR_CLIPBOARD', hash });
    } finally {
      await offscreen.closeDocument().catch(() => undefined);
    }
    return;
  }

  // Firefox's background page has the clipboard itself
  try {
    const current = await navigator.clipboard.readText();
    if ((await sha256Hex(current)) === hash) await navigator.clipboard.writeText('');
  } catch {
    // Nothing more can be done without the permission
  }
}

export interface ExtensionLoginSummary {
  id: string;
  title: string;
  username: string;
  hasTotp: boolean;
  favorite?: boolean;
  urls: readonly string[];
  lastUsedAt?: string | null;
  updatedAt?: string;
}

export type ExtensionMessage =
  | { type: 'GET_STATUS' }
  | { type: 'IMPORT_BACKUP'; backupJson: string; backupPassword: string }
  | { type: 'CREATE_NEW_VAULT'; vaultName: string; masterPassword: string }
  | {
      type: 'IMPORT_EXTERNAL_FILE';
      fileContent: string;
      fileName?: string;
      masterPassword: string;
      mode: 'replace' | 'merge';
    }
  | { type: 'UNLOCK'; masterPassword: string }
  | { type: 'LOCK' }
  | { type: 'SET_PIN'; pin: string }
  | { type: 'CLEAR_PIN' }
  | { type: 'SET_PREFS'; lockMode: LockMode | '5min' | '10min' }
  | { type: 'SET_THEME'; theme: ThemeMode }
  | { type: 'SET_PALETTE'; palette: PaletteMode }
  | { type: 'UNLOCK_WITH_PIN'; pin: string }
  | { type: 'HAS_MATCH_FOR_ORIGIN' }
  | { type: 'OPEN_UNLOCK_POPUP' }
  | { type: 'FILL_TAB_CREDENTIAL'; tabId: number; id: string }
  | { type: 'GET_MATCHES'; origin: string }
  | { type: 'SEARCH_LOGINS'; query: string; limit?: number; filter?: 'all' | 'favorites' | 'totp' | 'logins' }
  | { type: 'LIST_ITEMS'; category: VaultCategory; query?: string; sort?: SortMode; limit?: number }
  | { type: 'GET_FULL_ITEM'; id: string }
  | {
      type: 'UPSERT_ITEM';
      id?: string;
      itemType: VaultItemType;
      title: string;
      favorite?: boolean;
      tags?: string[];
      payload: Record<string, unknown>;
    }
  | { type: 'GET_HEALTH_SUMMARY' }
  | { type: 'GET_CREDENTIALS'; id: string; origin?: string }
  | { type: 'GET_ITEM_DETAIL'; id: string }
  | { type: 'LIST_OTHER_ITEMS'; category: 'cards' | 'notes'; query?: string }
  | { type: 'GET_TOTP'; id: string }
  | { type: 'GENERATE_PASSWORD'; length?: number }
  | { type: 'ADD_LOGIN'; title: string; username: string; password: string; url: string; totpSecret?: string; notes?: string }
  | {
      type: 'UPDATE_LOGIN';
      id: string;
      title: string;
      username: string;
      password: string;
      urls: string[];
      totpSecret?: string;
      notes?: string;
      favorite?: boolean;
    }
  | { type: 'DELETE_LOGIN'; id: string }
  | { type: 'TOGGLE_FAVORITE'; id: string }
  | { type: 'RECORD_USAGE'; id: string }
  | { type: 'CHECK_CAPTURE_LOGIN'; origin: string; title: string; username: string; password: string }
  | { type: 'CONSUME_PENDING_CAPTURE' }
  | { type: 'SAVE_CAPTURED_LOGIN'; origin: string; title: string; username: string; password: string; existingId?: string }
  | { type: 'EXPORT_BACKUP'; backupPassword: string }
  | { type: 'CLIPBOARD_COPIED'; value: string };

export default defineBackground(() => {
  void browser.storage.local
    .get([LOCK_MODE_STORAGE_KEY, THEME_STORAGE_KEY, PALETTE_STORAGE_KEY])
    .then((res) => {
      const normalized = normalizeLockMode(res[LOCK_MODE_STORAGE_KEY]);
      if (normalized) currentLockMode = normalized;
      const theme = normalizeThemeMode(res[THEME_STORAGE_KEY]);
      if (theme) currentTheme = theme;
      const palette = normalizePaletteMode(res[PALETTE_STORAGE_KEY]);
      if (palette) currentPalette = palette;
    });
  browser.idle.setDetectionInterval(DEFAULT_AUTO_LOCK_MINUTES * 60);
  void (
    browser.storage as unknown as {
      session?: { setAccessLevel?: (o: { accessLevel: 'TRUSTED_CONTEXTS' }) => Promise<void> };
    }
  ).session?.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === AUTO_LOCK_ALARM) {
      void lockVault();
    }
    if (alarm.name === CLIPBOARD_ALARM) {
      void clearClipboardIfOurs();
    }
  });

  browser.idle.onStateChanged.addListener((state) => {
    if (state === 'locked') {
      void lockVault();
    }
  });

  browser.commands?.onCommand?.addListener((command) => {
    if (command !== 'autofill-current-site') return;
    void (async () => {
      await restoreSession();
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !tab.url) return;
      let origin = '';
      try {
        origin = new URL(tab.url).origin;
      } catch {
        return;
      }
      if (!isAllowedAutofillOrigin(origin)) return;
      if (!inMemoryDomain) {
        const url = browser.runtime.getURL(
          `/popup.html?mode=autofill&tabId=${tab.id}&origin=${encodeURIComponent(origin)}`
        );
        await browser.windows.create({ url, type: 'popup', width: 384, height: 520, focused: true });
        return;
      }
      const matches = inMemoryDomain.items.filter((item) => {
        if (item.archived || !LOGIN_TYPES.has(item.type)) return false;
        const urls = ((item.payload ?? {}) as Partial<LoginPayload>).urls ?? [];
        return urls.some((u) => doesUrlMatchOrigin(u, origin));
      });
      if (matches.length === 1) {
        const payload = (matches[0]!.payload ?? {}) as Partial<LoginPayload>;
        await browser.tabs.sendMessage(
          tab.id,
          { type: 'APPLY_FILL', username: payload.username ?? '', password: payload.password ?? '' },
          { frameId: 0 }
        );
        await recordItemUsage(matches[0]!.id);
        if (currentLockMode === 'every_fill') await lockVault();
      } else {
        const url = browser.runtime.getURL(
          `/popup.html?mode=autofill&tabId=${tab.id}&origin=${encodeURIComponent(origin)}`
        );
        await browser.windows.create({ url, type: 'popup', width: 384, height: 520, focused: true });
      }
    })();
  });

  browser.runtime.onMessage.addListener((msg: ExtensionMessage, sender, sendResponse) => {
    void handleMessage(msg, sender).then(sendResponse);
    return true;
  });
});

async function handleMessage(
  msg: ExtensionMessage,
  sender?: { url?: string; frameId?: number; tab?: { id?: number; url?: string } }
): Promise<unknown> {
  try {
    const isExtSender = isExtensionPageSender(sender);
    const extOnlyTypes = new Set([
      'GET_STATUS',
      'IMPORT_BACKUP',
      'CREATE_NEW_VAULT',
      'IMPORT_EXTERNAL_FILE',
      'UNLOCK',
      'LOCK',
      'SET_PIN',
      'CLEAR_PIN',
      'SET_PREFS',
      'SET_THEME',
      'SET_PALETTE',
      'UNLOCK_WITH_PIN',
      'FILL_TAB_CREDENTIAL',
      'SEARCH_LOGINS',
      'LIST_ITEMS',
      'GET_FULL_ITEM',
      'UPSERT_ITEM',
      'GET_HEALTH_SUMMARY',
      'GET_ITEM_DETAIL',
      'LIST_OTHER_ITEMS',
      'ADD_LOGIN',
      'UPDATE_LOGIN',
      'DELETE_LOGIN',
      'TOGGLE_FAVORITE',
      'RECORD_USAGE',
      'EXPORT_BACKUP',
    ]);
    if (extOnlyTypes.has(msg.type) && !isExtSender) {
      return { ok: false, error: 'Unauthorized sender' };
    }
    await restoreSession();

    switch (msg.type) {
      case 'GET_STATUS': {
        const stored = await browser.storage.local.get([
          VAULT_STORAGE_KEY,
          LOCK_MODE_STORAGE_KEY,
          THEME_STORAGE_KEY,
          PALETTE_STORAGE_KEY,
        ]);
        const normalized = normalizeLockMode(stored[LOCK_MODE_STORAGE_KEY]);
        if (normalized) currentLockMode = normalized;
        const theme = normalizeThemeMode(stored[THEME_STORAGE_KEY]);
        if (theme) currentTheme = theme;
        const palette = normalizePaletteMode(stored[PALETTE_STORAGE_KEY]);
        if (palette) currentPalette = palette;
        const hasVault = Boolean(stored[VAULT_STORAGE_KEY]);
        const isUnlocked = Boolean(inMemoryVaultKey && inMemoryDomain);
        const hasPin = Boolean(await sessionGet(PIN_SESSION_KEY));
        if (isUnlocked) await resetAutoLockAlarm();
        const counts = inMemoryDomain ? computeCategoryCounts(inMemoryDomain.items) : undefined;
        return {
          ok: true,
          hasVault,
          isUnlocked,
          hasPin,
          lockMode: currentLockMode,
          theme: currentTheme,
          palette: currentPalette,
          vaultName: inMemoryDomain?.metadata.name ?? 'AegisVault',
          itemCount: inMemoryDomain?.items.filter((i) => !i.archived && LOGIN_TYPES.has(i.type)).length ?? 0,
          cardsCount: inMemoryDomain?.items.filter((i) => !i.archived && CARD_TYPES.has(i.type)).length ?? 0,
          notesCount: inMemoryDomain?.items.filter((i) => !i.archived && NOTE_TYPES.has(i.type)).length ?? 0,
          counts,
          pendingCount: (await getPendingIds()).length,
          backupDate: inMemoryDomain?.metadata.updatedAt ?? null,
        };
      }

      case 'SET_PALETTE': {
        const normalized = normalizePaletteMode(msg.palette);
        if (!normalized) return { ok: false, error: 'Invalid palette' };
        currentPalette = normalized;
        await browser.storage.local.set({ [PALETTE_STORAGE_KEY]: currentPalette });
        return { ok: true, palette: currentPalette };
      }

      case 'LIST_ITEMS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [], matchCount: 0 };
        await resetAutoLockAlarm();
        const usageMap = await getUsageMap();
        const q = (msg.query ?? '').trim().toLowerCase();
        const sort = msg.sort ?? 'recent';
        const limit = Math.min(500, Math.max(25, msg.limit ?? 80));
        const matches: UniversalItemSummary[] = [];
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          const bucket = getCategoryForType(item.type);
          if (msg.category === 'favorites' && !item.favorite) continue;
          if (
            msg.category !== 'all' &&
            msg.category !== 'favorites' &&
            msg.category !== 'dashboard' &&
            bucket !== msg.category
          ) {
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
          ok: true,
          results: matches.slice(0, limit),
          matchCount: matches.length,
          counts: computeCategoryCounts(inMemoryDomain.items),
        };
      }

      case 'GET_FULL_ITEM': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        await resetAutoLockAlarm();
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        if (!item) return { ok: false, error: 'Item not found' };
        const usageMap = await getUsageMap();
        return {
          ok: true,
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

      case 'UPSERT_ITEM': {
        if (!inMemoryDomain || !inMemoryVaultKey) return { ok: false, locked: true };
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault found.' };
        const now = new Date().toISOString();
        const cleanTitle = msg.title.trim() || ITEM_TYPE_LABELS[msg.itemType] || 'Untitled';
        const pending = new Set(await getPendingIds());
        let savedId = msg.id;
        let nextItems: VaultItemEnvelope[];

        if (msg.id) {
          let found = false;
          nextItems = inMemoryDomain.items.map((item) => {
            if (item.id !== msg.id) return item;
            found = true;
            const prevPayload = (item.payload ?? {}) as Record<string, unknown>;
            const nextPayload = { ...prevPayload, ...msg.payload };
            let nextHistory: readonly PasswordHistoryEntry[] | undefined = item.passwordHistory;
            const prevPw = typeof prevPayload.password === 'string' ? prevPayload.password : '';
            const newPw = typeof nextPayload.password === 'string' ? nextPayload.password : '';
            if (prevPw && newPw && prevPw !== newPw && LOGIN_TYPES.has(msg.itemType)) {
              const entry: PasswordHistoryEntry = {
                id: generateSecureId('pwh'),
                password: prevPw,
                archivedAt: now,
              };
              nextHistory = [entry, ...(item.passwordHistory ?? [])].slice(0, 10);
            }
            return {
              ...item,
              type: msg.itemType,
              title: cleanTitle,
              favorite: msg.favorite ?? item.favorite,
              tags: msg.tags ?? item.tags,
              payload: nextPayload,
              passwordHistory: nextHistory,
              updatedAt: now,
            };
          });
          if (!found) return { ok: false, error: 'Item not found.' };
          pending.add(msg.id);
        } else {
          savedId = generateSecureId('ext');
          const created: VaultItemEnvelope = {
            id: savedId,
            type: msg.itemType,
            title: cleanTitle,
            favorite: Boolean(msg.favorite),
            archived: false,
            tags: msg.tags ?? ['extension'],
            createdAt: now,
            updatedAt: now,
            payload: msg.payload,
          };
          nextItems = [created, ...inMemoryDomain.items];
          pending.add(savedId);
        }

        const nextDomain: DecryptedVaultDomain = {
          ...inMemoryDomain,
          metadata: { ...inMemoryDomain.metadata, updatedAt: now },
          items: nextItems,
        };
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: nextContainer,
          [PENDING_IDS_KEY]: Array.from(pending),
        });
        inMemoryDomain = nextDomain;
        await rebuildDomainHashIndex(nextDomain);
        await resetAutoLockAlarm();
        return { ok: true, id: savedId };
      }

      case 'GET_HEALTH_SUMMARY': {
        if (!inMemoryDomain) {
          return {
            ok: false,
            locked: true,
            score: 0,
            totalLogins: 0,
            weakIds: [],
            reusedGroups: [],
            oldPasswordIds: [],
            missingTotpCount: 0,
            itemsById: {},
          };
        }
        await resetAutoLockAlarm();
        const logins = inMemoryDomain.items.filter((i) => !i.archived && LOGIN_TYPES.has(i.type));
        const weakIds: string[] = [];
        const oldPasswordIds: string[] = [];
        const pwBuckets = new Map<string, string[]>();
        const itemsById: Record<string, { id: string; title: string; subtitle: string; type: VaultItemType; updatedAt: string }> = {};
        let missingTotpCount = 0;
        const oldCutoffMs = Date.now() - 180 * 24 * 60 * 60 * 1000;

        for (const item of logins) {
          const p = (item.payload ?? {}) as Partial<LoginPayload>;
          const pw = p.password ?? '';
          itemsById[item.id] = {
            id: item.id,
            title: item.title,
            subtitle: p.username || p.urls?.[0] || 'No username',
            type: item.type,
            updatedAt: item.updatedAt,
          };
          if (!p.totpSecret) missingTotpCount++;
          const hasUpper = /[A-Z]/.test(pw);
          const hasLower = /[a-z]/.test(pw);
          const hasNum = /[0-9]/.test(pw);
          const hasSym = /[^A-Za-z0-9]/.test(pw);
          const classes = [hasUpper, hasLower, hasNum, hasSym].filter(Boolean).length;
          if (pw.length > 0 && (pw.length < 12 || (pw.length < 16 && classes < 3))) {
            weakIds.push(item.id);
          }
          if (pw.length > 0) {
            const hash = await sha256Hex(pw);
            const list = pwBuckets.get(hash) ?? [];
            list.push(item.id);
            pwBuckets.set(hash, list);
          }
          const updatedMs = Date.parse(item.updatedAt);
          if (!Number.isNaN(updatedMs) && updatedMs < oldCutoffMs) {
            oldPasswordIds.push(item.id);
          }
        }

        const reusedGroups = Array.from(pwBuckets.entries())
          .filter(([, ids]) => ids.length > 1)
          .map(([passwordHash, itemIds]) => ({ passwordHash, itemIds }));

        const total = logins.length;
        let score = 100;
        if (total > 0) {
          const reusedCount = reusedGroups.reduce((sum, g) => sum + g.itemIds.length, 0);
          score -= Math.round((weakIds.length / total) * 45);
          score -= Math.round((reusedCount / total) * 35);
          score -= Math.round((oldPasswordIds.length / total) * 15);
          score = Math.max(0, Math.min(100, score));
        }

        return {
          ok: true,
          score,
          totalLogins: total,
          weakIds,
          reusedGroups,
          oldPasswordIds,
          missingTotpCount,
          itemsById,
        };
      }

      case 'SET_THEME': {
        const normalized = normalizeThemeMode(msg.theme);
        if (!normalized) return { ok: false, error: 'Invalid theme' };
        currentTheme = normalized;
        await browser.storage.local.set({ [THEME_STORAGE_KEY]: currentTheme });
        return { ok: true, theme: currentTheme };
      }

      case 'CREATE_NEW_VAULT': {
        if (msg.masterPassword.length < 12) {
          return { ok: false, error: 'Use at least 12 characters for your Master Password.' };
        }
        const now = new Date().toISOString();
        const emptyDomain: DecryptedVaultDomain = {
          metadata: {
            id: generateSecureId('vault'),
            name: msg.vaultName.trim() || 'My AegisVault',
            createdAt: now,
            updatedAt: now,
            formatVersion: FORMAT_VERSION,
            cryptoProfile: CRYPTO_PROFILE,
          },
          settings: { ...DEFAULT_VAULT_SETTINGS, theme: currentTheme },
          items: [],
          folders: [],
          attachments: [],
          auditEvents: [],
        };
        const { container, vaultKey } = await createEncryptedVault(msg.masterPassword, emptyDomain);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: container,
          [PENDING_IDS_KEY]: [],
        });
        await sessionRemove([PIN_SESSION_KEY, PIN_ATTEMPTS_KEY]);
        await openSession(vaultKey, emptyDomain);
        void rebuildDomainHashIndex(emptyDomain);
        return { ok: true, vaultName: emptyDomain.metadata.name };
      }

      case 'IMPORT_EXTERNAL_FILE': {
        const detectedFormat = detectExternalFormat(msg.fileContent);
        const parsed = importExternalPasswordFile(msg.fileContent, detectedFormat === 'unknown' ? undefined : detectedFormat);
        const now = new Date().toISOString();
        const importedLogins = parsed.items.filter((i) => !i.archived);

        if (msg.mode === 'merge' && inMemoryDomain && inMemoryVaultKey) {
          const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
          const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
          if (!container) return { ok: false, error: 'No vault found.' };
          const dedupeKey = (item: VaultItemEnvelope) => {
            const p = (item.payload ?? {}) as Partial<LoginPayload>;
            return `${item.title.trim().toLowerCase()}|${(p.username ?? '').trim().toLowerCase()}|${(p.urls?.[0] ?? '').trim().toLowerCase()}`;
          };
          const existingKeys = new Set(inMemoryDomain.items.map(dedupeKey));
          const toAdd: VaultItemEnvelope[] = [];
          let skippedCount = 0;
          for (const item of importedLogins) {
            const k = dedupeKey(item);
            if (existingKeys.has(k)) {
              skippedCount++;
              continue;
            }
            existingKeys.add(k);
            toAdd.push(item);
          }
          const nextDomain: DecryptedVaultDomain = {
            ...inMemoryDomain,
            metadata: { ...inMemoryDomain.metadata, updatedAt: now },
            items: [...inMemoryDomain.items, ...toAdd],
          };
          await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
          await browser.storage.local.set({
            [VAULT_STORAGE_KEY]: nextContainer,
            [PENDING_IDS_KEY]: [...(await getPendingIds()), ...toAdd.map((i) => i.id)],
          });
          inMemoryDomain = nextDomain;
          await rebuildDomainHashIndex(nextDomain);
          await resetAutoLockAlarm();
          return {
            ok: true,
            importedCount: toAdd.length,
            skippedCount,
            detectedFormat: parsed.formatDetected,
          };
        }

        if (msg.masterPassword.length < 12) {
          return { ok: false, error: 'Use at least 12 characters for your Master Password.' };
        }
        const nextDomain: DecryptedVaultDomain = {
          metadata: {
            id: generateSecureId('vault'),
            name: 'AegisVault',
            createdAt: now,
            updatedAt: now,
            formatVersion: FORMAT_VERSION,
            cryptoProfile: CRYPTO_PROFILE,
          },
          settings: { ...DEFAULT_VAULT_SETTINGS, theme: currentTheme },
          items: importedLogins,
          folders: parsed.folders,
          attachments: [],
          auditEvents: [],
        };
        const { container, vaultKey } = await createEncryptedVault(msg.masterPassword, nextDomain);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: container,
          [PENDING_IDS_KEY]: [],
        });
        await sessionRemove([PIN_SESSION_KEY, PIN_ATTEMPTS_KEY]);
        await openSession(vaultKey, nextDomain);
        void rebuildDomainHashIndex(nextDomain);
        return {
          ok: true,
          importedCount: importedLogins.length,
          skippedCount: 0,
          detectedFormat: parsed.formatDetected,
        };
      }

      case 'SET_PREFS': {
        const normalized = normalizeLockMode(msg.lockMode);
        if (!normalized) {
          return { ok: false, error: 'Invalid lockMode' };
        }
        currentLockMode = normalized;
        await browser.storage.local.set({ [LOCK_MODE_STORAGE_KEY]: currentLockMode });
        const idleMinutes = currentLockMode === '5m' ? 5 : DEFAULT_AUTO_LOCK_MINUTES;
        browser.idle.setDetectionInterval(idleMinutes * 60);
        await resetAutoLockAlarm(true);
        return { ok: true, lockMode: currentLockMode };
      }

      case 'IMPORT_BACKUP': {
        const imported = await importEncryptedVault(msg.backupJson, msg.backupPassword);
        const {
          bundledAttachments: _b,
          restoredAttachmentBlobs: _r,
          ...cleanDomain
        } = imported;
        const existing = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const pendingIds = await getPendingIds();
        if (existing[VAULT_STORAGE_KEY] && pendingIds.length > 0 && !inMemoryDomain) {
          return { ok: false, error: 'Unlock first, so the logins you added here are kept.' };
        }
        const { domain: nextDomain, stillPending } = keepPendingItems(cleanDomain, inMemoryDomain, pendingIds);
        const { container, vaultKey } = await createEncryptedVault(msg.backupPassword, nextDomain);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: container,
          [PENDING_IDS_KEY]: stillPending,
        });
        // The PIN wraps the old vault's key, so it can't open the new one
        await sessionRemove([PIN_SESSION_KEY, PIN_ATTEMPTS_KEY]);
        await openSession(vaultKey, nextDomain);
        void rebuildDomainHashIndex(nextDomain);
        return { ok: true, vaultName: cleanDomain.metadata.name };
      }

      case 'UNLOCK': {
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY];
        if (!container) {
          return { ok: false, error: 'No vault imported yet. Import a .aegisvault backup first.' };
        }
        const { domain, vaultKey } = await unlockEncryptedVault(msg.masterPassword, container);
        await openSession(vaultKey, domain);
        void rebuildDomainHashIndex(domain);
        return { ok: true, vaultName: domain.metadata.name };
      }

      case 'SET_PIN': {
        if (!inMemoryVaultKey) return { ok: false, error: 'Unlock vault before setting a PIN.' };
        if (!/^\d{6}$/.test(msg.pin)) return { ok: false, error: 'PIN must be exactly 6 digits.' };
        await cryptoProvider.init();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const kek = await cryptoProvider.deriveKeyFromPassword({ password: msg.pin, salt, params: PIN_KDF_PARAMS });
        try {
          const aad = cryptoProvider.fromString('aegis-ext-pin-v1');
          const enc = cryptoProvider.aeadEncrypt({ plaintext: inMemoryVaultKey, key: kek, aad });
          await sessionSet(PIN_SESSION_KEY, {
            saltB64: cryptoProvider.toBase64(salt),
            nonceB64: cryptoProvider.toBase64(enc.nonce),
            ciphertextB64: cryptoProvider.toBase64(enc.ciphertext),
          });
          await sessionSet(PIN_ATTEMPTS_KEY, 0);
          pinLockoutUntil = 0;
          return { ok: true };
        } finally {
          cryptoProvider.memzero(kek);
        }
      }

      case 'CLEAR_PIN': {
        await sessionRemove([PIN_SESSION_KEY, PIN_ATTEMPTS_KEY]);
        pinLockoutUntil = 0;
        return { ok: true };
      }

      case 'UNLOCK_WITH_PIN': {
        if (Date.now() < pinLockoutUntil) {
          const waitSec = Math.ceil((pinLockoutUntil - Date.now()) / 1000);
          return { ok: false, error: `Wait ${waitSec}s before retrying PIN` };
        }
        const wrapped = await sessionGet<{ saltB64: string; nonceB64: string; ciphertextB64: string }>(PIN_SESSION_KEY);
        if (!wrapped) {
          return { ok: false, pinWiped: true, error: 'PIN unavailable. Unlock with Master Password.' };
        }
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY];
        if (!container) {
          return { ok: false, error: 'No vault imported yet.' };
        }
        await cryptoProvider.init();
        const salt = cryptoProvider.fromBase64(wrapped.saltB64);
        const kek = await cryptoProvider.deriveKeyFromPassword({ password: msg.pin, salt, params: PIN_KDF_PARAMS });
        let recoveredKey: Uint8Array;
        try {
          const aad = cryptoProvider.fromString('aegis-ext-pin-v1');
          recoveredKey = cryptoProvider.aeadDecrypt({
            nonce: cryptoProvider.fromBase64(wrapped.nonceB64),
            ciphertext: cryptoProvider.fromBase64(wrapped.ciphertextB64),
            key: kek,
            aad,
          });
        } catch {
          const prev = (await sessionGet<number>(PIN_ATTEMPTS_KEY)) ?? 0;
          const next = prev + 1;
          if (next >= MAX_PIN_ATTEMPTS) {
            await sessionRemove([PIN_SESSION_KEY, PIN_ATTEMPTS_KEY]);
            pinLockoutUntil = 0;
            return {
              ok: false,
              pinWiped: true,
              error: 'Too many wrong PIN attempts. PIN cleared — use your Master Password.',
            };
          }
          await sessionSet(PIN_ATTEMPTS_KEY, next);
          pinLockoutUntil = Date.now() + (PIN_DELAYS_MS[next] ?? 10000);
          return {
            ok: false,
            attemptsRemaining: MAX_PIN_ATTEMPTS - next,
            error: 'Incorrect PIN',
          };
        } finally {
          cryptoProvider.memzero(kek);
        }
        const domain = await decryptVaultPayloadWithKey(container as EncryptedVaultContainer, recoveredKey, cryptoProvider);
        await sessionSet(PIN_ATTEMPTS_KEY, 0);
        pinLockoutUntil = 0;
        await openSession(recoveredKey, domain);
        return { ok: true, vaultName: domain.metadata.name };
      }

      case 'HAS_MATCH_FOR_ORIGIN': {
        const rawUrl = sender?.url;
        if (!rawUrl) return { ok: true, hasMatch: false };
        if (sender?.frameId && sender?.tab?.url) {
          try {
            if (new URL(rawUrl).origin !== new URL(sender.tab.url).origin) {
              return { ok: true, hasMatch: false };
            }
          } catch {
            return { ok: true, hasMatch: false };
          }
        }
        const origin = new URL(rawUrl).origin;
        if (!isAllowedAutofillOrigin(origin)) return { ok: true, hasMatch: false };
        const hasPin = Boolean(await sessionGet(PIN_SESSION_KEY));
        if (inMemoryDomain) {
          const hasMatch = inMemoryDomain.items.some((item) => {
            if (item.archived) return false;
            if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
              return false;
            }
            const urls = ((item.payload ?? {}) as Partial<LoginPayload>).urls ?? [];
            return urls.some((u) => doesUrlMatchOrigin(u, origin));
          });
          return { ok: true, hasMatch, isUnlocked: true, hasPin };
        }
        const host = normalizeDomainHost(origin);
        if (!host) return { ok: true, hasMatch: false, isUnlocked: false, hasPin };
        const data = await browser.storage.local.get([DOMAIN_SALT_KEY, DOMAIN_HASH_INDEX_KEY]);
        const salt = data[DOMAIN_SALT_KEY];
        const hashes = (data[DOMAIN_HASH_INDEX_KEY] as string[] | undefined) ?? [];
        if (typeof salt !== 'string' || hashes.length === 0) {
          return { ok: true, hasMatch: false, isUnlocked: false, hasPin };
        }
        const h = await hashDomain(salt, host);
        const rootDomain = getRegistrableDomain(host);
        const rootH = rootDomain && rootDomain !== host ? await hashDomain(salt, rootDomain) : null;
        const hasMatch = hashes.includes(h) || (rootH !== null && hashes.includes(rootH));
        return { ok: true, hasMatch, isUnlocked: false, hasPin };
      }

      case 'OPEN_UNLOCK_POPUP': {
        const rawUrl = sender?.url;
        const tabId = sender?.tab?.id;
        if (!rawUrl || tabId === undefined) return { ok: false };
        const origin = new URL(rawUrl).origin;
        const url = browser.runtime.getURL(
          `/popup.html?mode=autofill&tabId=${tabId}&origin=${encodeURIComponent(origin)}`
        );
        await browser.windows.create({ url, type: 'popup', width: 370, height: 480, focused: true });
        return { ok: true };
      }

      case 'FILL_TAB_CREDENTIAL': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        const tab = await browser.tabs.get(msg.tabId);
        if (!tab?.url) return { ok: false, error: 'Tab URL unavailable' };
        const tabOrigin = new URL(tab.url).origin;
        if (!isAllowedAutofillOrigin(tabOrigin)) {
          return { ok: false, error: 'Insecure origin blocked' };
        }
        const item = inMemoryDomain.items.find((i) => i.id === msg.id);
        if (!item) return { ok: false, error: 'Item not found' };
        const payload = (item.payload ?? {}) as Partial<LoginPayload>;
        const urls = payload.urls ?? [];
        if (!urls.some((u) => doesUrlMatchOrigin(u, tabOrigin))) {
          return { ok: false, error: 'Origin mismatch blocked' };
        }
        await browser.tabs.sendMessage(
          msg.tabId,
          { type: 'APPLY_FILL', username: payload.username ?? '', password: payload.password ?? '' },
          { frameId: 0 }
        );
        await recordItemUsage(msg.id);
        if (currentLockMode === 'every_fill') {
          await lockVault();
        }
        return { ok: true };
      }

      case 'LOCK': {
        await lockVault();
        return { ok: true };
      }

      case 'GET_MATCHES': {
        if (!inMemoryDomain) return { ok: false, locked: true, matches: [] };
        const effectiveOrigin = isExtSender ? msg.origin : getEffectiveContentOrigin(sender);
        if (!effectiveOrigin || !isAllowedAutofillOrigin(effectiveOrigin)) {
          return { ok: true, matches: [], insecureOrigin: true };
        }
        const usageMap = await getUsageMap();
        await resetAutoLockAlarm();
        const matches: ExtensionLoginSummary[] = [];
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (!LOGIN_TYPES.has(item.type)) continue;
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
        return { ok: true, matches };
      }

      case 'SEARCH_LOGINS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [] };
        await resetAutoLockAlarm();
        const usageMap = await getUsageMap();
        const q = msg.query.trim().toLowerCase();
        const limit = Math.min(500, Math.max(25, msg.limit ?? 25));
        const filter = msg.filter ?? 'all';
        const filtered: ExtensionLoginSummary[] = [];
        let totalCount = 0;
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (!LOGIN_TYPES.has(item.type)) continue;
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
          ok: true,
          results: filtered.slice(0, limit),
          totalCount,
          matchCount: filtered.length,
        };
      }

      case 'GET_ITEM_DETAIL': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        await resetAutoLockAlarm();
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        if (!item) return { ok: false, error: 'Item not found' };
        const usageMap = await getUsageMap();
        const p = (item.payload ?? {}) as Partial<LoginPayload & CardPayload & { content?: string; note?: string }>;
        return {
          ok: true,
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

      case 'LIST_OTHER_ITEMS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [] };
        await resetAutoLockAlarm();
        const q = (msg.query ?? '').trim().toLowerCase();
        const targetSet = msg.category === 'cards' ? CARD_TYPES : NOTE_TYPES;
        const results = inMemoryDomain.items
          .filter((i) => !i.archived && targetSet.has(i.type))
          .map((item) => {
            const p = (item.payload ?? {}) as Partial<CardPayload & { content?: string; note?: string; notes?: string }>;
            const rawNum = (p.cardNumber ?? '').replace(/\s+/g, '');
            const subtitle =
              msg.category === 'cards'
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
        return { ok: true, results };
      }

      case 'RECORD_USAGE': {
        await recordItemUsage(msg.id);
        return { ok: true };
      }

      case 'UPDATE_LOGIN': {
        if (!inMemoryDomain || !inMemoryVaultKey) return { ok: false, locked: true };
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault found.' };
        const now = new Date().toISOString();
        let found = false;
        const nextItems = inMemoryDomain.items.map((item) => {
          if (item.id !== msg.id) return item;
          found = true;
          const prev = (item.payload ?? {}) as Partial<LoginPayload>;
          return {
            ...item,
            title: msg.title.trim() || item.title,
            favorite: msg.favorite ?? item.favorite,
            updatedAt: now,
            payload: {
              ...prev,
              username: msg.username.trim(),
              password: msg.password,
              urls: msg.urls.filter((u) => u.trim().length > 0),
              totpSecret: msg.totpSecret?.trim() || undefined,
              notes: msg.notes ?? prev.notes,
            },
          };
        });
        if (!found) return { ok: false, error: 'Item not found.' };
        const nextDomain: DecryptedVaultDomain = { ...inMemoryDomain, items: nextItems };
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        const pending = new Set(await getPendingIds());
        pending.add(msg.id);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: nextContainer,
          [PENDING_IDS_KEY]: Array.from(pending),
        });
        inMemoryDomain = nextDomain;
        await rebuildDomainHashIndex(nextDomain);
        await resetAutoLockAlarm();
        return { ok: true };
      }

      case 'DELETE_LOGIN': {
        if (!inMemoryDomain || !inMemoryVaultKey) return { ok: false, locked: true };
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault found.' };
        const nextDomain: DecryptedVaultDomain = {
          ...inMemoryDomain,
          items: inMemoryDomain.items.filter((i) => i.id !== msg.id),
        };
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        const pending = (await getPendingIds()).filter((id) => id !== msg.id);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: nextContainer,
          [PENDING_IDS_KEY]: pending,
        });
        inMemoryDomain = nextDomain;
        await rebuildDomainHashIndex(nextDomain);
        await resetAutoLockAlarm();
        return { ok: true };
      }

      case 'TOGGLE_FAVORITE': {
        if (!inMemoryDomain || !inMemoryVaultKey) return { ok: false, locked: true };
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault found.' };
        let nextFav = false;
        const nextItems = inMemoryDomain.items.map((i) => {
          if (i.id !== msg.id) return i;
          nextFav = !i.favorite;
          return { ...i, favorite: nextFav, updatedAt: new Date().toISOString() };
        });
        const nextDomain: DecryptedVaultDomain = { ...inMemoryDomain, items: nextItems };
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        await browser.storage.local.set({ [VAULT_STORAGE_KEY]: nextContainer });
        inMemoryDomain = nextDomain;
        await resetAutoLockAlarm();
        return { ok: true, favorite: nextFav };
      }

      case 'CHECK_CAPTURE_LOGIN': {
        const effectiveOrigin = getEffectiveContentOrigin(sender);
        if (!effectiveOrigin || !isAllowedAutofillOrigin(effectiveOrigin)) {
          return { ok: false, shouldPrompt: false };
        }
        if (!msg.password || !msg.username.trim()) {
          return { ok: true, shouldPrompt: false };
        }
        if (!inMemoryDomain) {
          return { ok: true, shouldPrompt: false, locked: true };
        }
        const userLower = msg.username.trim().toLowerCase();
        const existing = inMemoryDomain.items.find((item) => {
          if (item.archived || !LOGIN_TYPES.has(item.type)) return false;
          const p = (item.payload ?? {}) as Partial<LoginPayload>;
          const matchesSite = (p.urls ?? []).some((u) => doesUrlMatchOrigin(u, effectiveOrigin));
          return matchesSite && (p.username ?? '').trim().toLowerCase() === userLower;
        });
        if (existing) {
          const prevPw = ((existing.payload ?? {}) as Partial<LoginPayload>).password ?? '';
          if (prevPw === msg.password) {
            return { ok: true, shouldPrompt: false };
          }
          await sessionSet(PENDING_CAPTURE_KEY, {
            origin: effectiveOrigin,
            title: msg.title,
            username: msg.username.trim(),
            password: msg.password,
            action: 'update' as const,
            existingId: existing.id,
            expiresAt: Date.now() + PENDING_CAPTURE_TTL_MS,
          });
          return { ok: true, shouldPrompt: true, action: 'update', existingId: existing.id };
        }
        await sessionSet(PENDING_CAPTURE_KEY, {
          origin: effectiveOrigin,
          title: msg.title,
          username: msg.username.trim(),
          password: msg.password,
          action: 'save' as const,
          expiresAt: Date.now() + PENDING_CAPTURE_TTL_MS,
        });
        return { ok: true, shouldPrompt: true, action: 'save' };
      }

      case 'CONSUME_PENDING_CAPTURE': {
        const effectiveOrigin = getEffectiveContentOrigin(sender);
        if (!effectiveOrigin || !isAllowedAutofillOrigin(effectiveOrigin)) {
          return { ok: true, pending: null };
        }
        const pending = (await sessionGet(PENDING_CAPTURE_KEY)) as
          | {
              origin: string;
              title: string;
              username: string;
              password: string;
              action: 'save' | 'update';
              existingId?: string;
              expiresAt: number;
            }
          | undefined;
        await sessionRemove([PENDING_CAPTURE_KEY]);
        if (!pending || pending.origin !== effectiveOrigin || Date.now() >= pending.expiresAt) {
          return { ok: true, pending: null };
        }
        return { ok: true, pending };
      }

      case 'SAVE_CAPTURED_LOGIN': {
        const effectiveOrigin = getEffectiveContentOrigin(sender);
        if (!effectiveOrigin || !isAllowedAutofillOrigin(effectiveOrigin)) {
          return { ok: false, error: 'Refused: insecure origin' };
        }
        if (!inMemoryDomain || !inMemoryVaultKey) {
          return { ok: false, locked: true };
        }
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault found.' };
        const now = new Date().toISOString();
        const pending = new Set(await getPendingIds());
        let nextDomain: DecryptedVaultDomain;
        if (msg.existingId) {
          nextDomain = {
            ...inMemoryDomain,
            items: inMemoryDomain.items.map((item) => {
              if (item.id !== msg.existingId) return item;
              const prev = (item.payload ?? {}) as Partial<LoginPayload>;
              return { ...item, updatedAt: now, payload: { ...prev, password: msg.password } };
            }),
          };
          pending.add(msg.existingId);
        } else {
          const host = normalizeDomainHost(effectiveOrigin) ?? effectiveOrigin;
          const newItem: VaultItemEnvelope = {
            id: generateSecureId('ext'),
            type: 'login',
            title: msg.title.trim() || host,
            favorite: false,
            archived: false,
            tags: ['extension'],
            createdAt: now,
            updatedAt: now,
            payload: { username: msg.username.trim(), password: msg.password, urls: [effectiveOrigin] },
          };
          nextDomain = { ...inMemoryDomain, items: [...inMemoryDomain.items, newItem] };
          pending.add(newItem.id);
        }
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: nextContainer,
          [PENDING_IDS_KEY]: Array.from(pending),
        });
        inMemoryDomain = nextDomain;
        await rebuildDomainHashIndex(nextDomain);
        await resetAutoLockAlarm();
        return { ok: true };
      }

      case 'GET_CREDENTIALS': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        if (!item) return { ok: false, error: 'Item not found' };
        const payload = (item.payload ?? {}) as Partial<LoginPayload>;

        if (!isExtSender) {
          const effectiveOrigin = getEffectiveContentOrigin(sender);
          if (!effectiveOrigin || !isAllowedAutofillOrigin(effectiveOrigin)) {
            return { ok: false, error: 'Refused: insecure or untrusted origin' };
          }
          if (!(payload.urls ?? []).some((u) => doesUrlMatchOrigin(u, effectiveOrigin))) {
            return { ok: false, error: 'Origin mismatch' };
          }
        } else if (msg.origin) {
          if (!isAllowedAutofillOrigin(msg.origin)) {
            return { ok: false, error: 'Refused: insecure or untrusted origin' };
          }
          if (!(payload.urls ?? []).some((u) => doesUrlMatchOrigin(u, msg.origin!))) {
            return { ok: false, error: 'Origin mismatch' };
          }
        }

        await resetAutoLockAlarm();
        const out = {
          ok: true,
          username: payload.username ?? '',
          password: payload.password ?? '',
        };
        if (!isExtSender && currentLockMode === 'every_fill') {
          await lockVault();
        }
        return out;
      }

      case 'GET_TOTP': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        await resetAutoLockAlarm();
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        if (!item) return { ok: false, error: 'Item not found' };
        if (!isExtSender) {
          const effectiveOrigin = getEffectiveContentOrigin(sender);
          const urls = ((item.payload ?? {}) as Partial<LoginPayload>).urls ?? [];
          if (!effectiveOrigin || !urls.some((u) => doesUrlMatchOrigin(u, effectiveOrigin))) {
            return { ok: false, error: 'Origin mismatch' };
          }
        }
        const p = (item.payload ?? {}) as Record<string, unknown>;
        const secret =
          typeof p.totpSecret === 'string' && p.totpSecret.trim()
            ? p.totpSecret.trim()
            : item.type === 'totp' && typeof p.secret === 'string' && p.secret.trim()
              ? p.secret.trim()
              : '';
        if (!secret) return { ok: false, error: 'No 2FA secret configured' };
        const res = await generateTotp(secret);
        return { ok: true, code: res.code, secondsRemaining: res.secondsRemaining };
      }

      case 'ADD_LOGIN': {
        if (!inMemoryDomain || !inMemoryVaultKey) return { ok: false, locked: true };
        const title = msg.title.trim();
        const url = msg.url.trim();
        if (!title && !url) return { ok: false, error: 'Enter a name or a web address.' };
        if (!msg.password) return { ok: false, error: 'Enter a password.' };
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
        if (!container) return { ok: false, error: 'No vault imported yet.' };
        const now = new Date().toISOString();
        const item: VaultItemEnvelope = {
          id: generateSecureId('ext'),
          type: 'login',
          title: title || (normalizeDomainHost(url) ?? url),
          favorite: false,
          archived: false,
          tags: ['extension'],
          createdAt: now,
          updatedAt: now,
          payload: {
            username: msg.username.trim(),
            password: msg.password,
            urls: url ? [url] : [],
            totpSecret: msg.totpSecret?.trim() || undefined,
            notes: msg.notes?.trim() || undefined,
          },
        };
        const nextDomain: DecryptedVaultDomain = { ...inMemoryDomain, items: [...inMemoryDomain.items, item] };
        await sessionRemove([PENDING_CAPTURE_KEY]);
        const nextContainer = await reencryptVaultPayload(nextDomain, inMemoryVaultKey, container, cryptoProvider);
        await browser.storage.local.set({
          [VAULT_STORAGE_KEY]: nextContainer,
          [PENDING_IDS_KEY]: [...(await getPendingIds()), item.id],
        });
        inMemoryDomain = nextDomain;
        await rebuildDomainHashIndex(nextDomain);
        await resetAutoLockAlarm();
        return { ok: true, id: item.id };
      }

      case 'CLIPBOARD_COPIED': {
        await scheduleClipboardClear(msg.value);
        return { ok: true };
      }

      case 'EXPORT_BACKUP': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        if (msg.backupPassword.length < 12) return { ok: false, error: 'Use at least 12 characters.' };
        await resetAutoLockAlarm();
        const pending = new Set(await getPendingIds());
        const onlyNew: DecryptedVaultDomain = {
          ...inMemoryDomain,
          items: inMemoryDomain.items.filter((i) => pending.has(i.id)),
          attachments: [],
        };
        if (onlyNew.items.length === 0) return { ok: false, error: 'There is nothing new to move.' };
        return {
          ok: true,
          backupJson: await exportEncryptedVault(onlyNew, msg.backupPassword),
          count: onlyNew.items.length,
        };
      }

      case 'GENERATE_PASSWORD': {
        const generated = generatePassword({
          length: msg.length ?? 20,
          uppercase: true,
          lowercase: true,
          numbers: true,
          symbols: true,
          excludeAmbiguous: true,
        });
        return { ok: true, password: generated.secret };
      }
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Extension operation failed',
    };
  }
}
