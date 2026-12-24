import { cryptoProvider } from '@aegis/security/crypto/SodiumCryptoProvider';
import type { EncryptedVaultContainer } from '@aegis/security/crypto/types';
import { exportEncryptedVault, importEncryptedVault } from '@aegis/security/export/vaultExport';
import { generateSecureId } from '@aegis/lib/security/ids';
import { generateTotp } from '@aegis/domain/totp/totpEngine';
import { generatePassword } from '@aegis/domain/generator/secretGenerator';
import type { DecryptedVaultDomain, LoginPayload, VaultItemEnvelope } from '@aegis/domain/vault/types';
import { sha256Hex } from '../lib/clipboardHash';
import { doesUrlMatchOrigin, getRegistrableDomain, isAllowedAutofillOrigin } from '../lib/domainMatch';

import { createEncryptedVault, decryptVaultPayloadWithKey, reencryptVaultPayload, unlockEncryptedVault } from '@aegis/security/crypto/vaultCrypto';
const PIN_KDF_PARAMS = { algorithm: 'argon2id' as const, memoryCost: 67108864, timeCost: 3, parallelism: 1 };
const VAULT_STORAGE_KEY = 'aegis_ext_encrypted_vault_v1';
const AUTO_LOCK_ALARM = 'aegis_ext_auto_lock';
const CLIPBOARD_ALARM = 'aegis_ext_clear_clipboard';
const CLIPBOARD_HASH_KEY = 'aegis_ext_clipboard_hash_v1';
const CLIPBOARD_CLEAR_MS = 30_000; // Chrome's shortest alarm
const LOCK_MODE_STORAGE_KEY = 'aegis_ext_lock_mode_v1';
type LockMode = '5m' | '10m' | 'every_fill';
let currentLockMode: LockMode = '5m';
const DEFAULT_AUTO_LOCK_MINUTES = 10;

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
  urls: readonly string[];
}

export type ExtensionMessage =
  | { type: 'GET_STATUS' }
  | { type: 'IMPORT_BACKUP'; backupJson: string; backupPassword: string }
  | { type: 'UNLOCK'; masterPassword: string }
  | { type: 'LOCK' }
  | { type: 'SET_PIN'; pin: string }
  | { type: 'CLEAR_PIN' }
  | { type: 'SET_PREFS'; lockMode: LockMode | '5min' | '10min' }
  | { type: 'UNLOCK_WITH_PIN'; pin: string }
  | { type: 'HAS_MATCH_FOR_ORIGIN' }
  | { type: 'OPEN_UNLOCK_POPUP' }
  | { type: 'FILL_TAB_CREDENTIAL'; tabId: number; id: string }
  | { type: 'GET_MATCHES'; origin: string }
  | { type: 'SEARCH_LOGINS'; query: string; limit?: number }
  | { type: 'GET_CREDENTIALS'; id: string; origin?: string }
  | { type: 'GET_TOTP'; id: string }
  | { type: 'GENERATE_PASSWORD'; length?: number }
  | { type: 'ADD_LOGIN'; title: string; username: string; password: string; url: string }
  | { type: 'EXPORT_BACKUP'; backupPassword: string }
  | { type: 'CLIPBOARD_COPIED'; value: string };

export default defineBackground(() => {
  void browser.storage.local.get(LOCK_MODE_STORAGE_KEY).then((res) => {
    const normalized = normalizeLockMode(res[LOCK_MODE_STORAGE_KEY]);
    if (normalized) {
      currentLockMode = normalized;
    }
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
      'IMPORT_BACKUP',
      'UNLOCK',
      'LOCK',
      'SET_PIN',
      'CLEAR_PIN',
      'SET_PREFS',
      'UNLOCK_WITH_PIN',
      'FILL_TAB_CREDENTIAL',
      'SEARCH_LOGINS',
      'GENERATE_PASSWORD',
      'ADD_LOGIN',
      'EXPORT_BACKUP',
      'CLIPBOARD_COPIED',
    ]);
    if (extOnlyTypes.has(msg.type) && !isExtSender) {
      return { ok: false, error: 'Unauthorized sender' };
    }
    await restoreSession();

    switch (msg.type) {
      case 'GET_STATUS': {
        const stored = await browser.storage.local.get([VAULT_STORAGE_KEY, LOCK_MODE_STORAGE_KEY]);
        const normalized = normalizeLockMode(stored[LOCK_MODE_STORAGE_KEY]);
        if (normalized) {
          currentLockMode = normalized;
        }
        const hasVault = Boolean(stored[VAULT_STORAGE_KEY]);
        const isUnlocked = Boolean(inMemoryVaultKey && inMemoryDomain);
        const hasPin = Boolean(await sessionGet(PIN_SESSION_KEY));
        if (isUnlocked) await resetAutoLockAlarm();
        return {
          ok: true,
          hasVault,
          isUnlocked,
          hasPin,
          lockMode: currentLockMode,
          vaultName: inMemoryDomain?.metadata.name ?? 'AegisVault',
          itemCount: inMemoryDomain?.items.filter((i) => !i.archived && LOGIN_TYPES.has(i.type)).length ?? 0,
          pendingCount: (await getPendingIds()).length,
          backupDate: inMemoryDomain?.metadata.updatedAt ?? null,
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
        await resetAutoLockAlarm();
        const matches: ExtensionLoginSummary[] = [];
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
            continue;
          }
          const payload = (item.payload ?? {}) as Partial<LoginPayload>;
          const urls = payload.urls ?? [];
          if (urls.some((u) => doesUrlMatchOrigin(u, effectiveOrigin))) {
            matches.push({
              id: item.id,
              title: item.title,
              username: payload.username ?? '',
              hasTotp: Boolean(payload.totpSecret),
              urls,
            });
          }
        }
        return { ok: true, matches };
      }

      case 'SEARCH_LOGINS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [] };
        await resetAutoLockAlarm();
        const q = msg.query.trim().toLowerCase();
        const limit = Math.min(500, Math.max(25, msg.limit ?? 25));
        const results: ExtensionLoginSummary[] = [];
        let totalCount = 0;
        let matchCount = 0;
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
            continue;
          }
          totalCount++;
          const payload = (item.payload ?? {}) as Partial<LoginPayload>;
          const username = payload.username ?? '';
          const urls = payload.urls ?? [];
          if (
            !q ||
            item.title.toLowerCase().includes(q) ||
            username.toLowerCase().includes(q) ||
            urls.some((u) => u.toLowerCase().includes(q))
          ) {
            matchCount++;
            if (results.length < limit) {
              results.push({
                id: item.id,
                title: item.title,
                username,
                hasTotp: Boolean(payload.totpSecret),
                urls,
              });
            }
          }
        }
        return { ok: true, results, totalCount, matchCount };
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
        const secret = (item.payload as Partial<LoginPayload> | undefined)?.totpSecret;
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
          payload: { username: msg.username.trim(), password: msg.password, urls: url ? [url] : [] },
        };
        const nextDomain: DecryptedVaultDomain = { ...inMemoryDomain, items: [...inMemoryDomain.items, item] };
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
