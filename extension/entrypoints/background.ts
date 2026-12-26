import { cryptoProvider } from '@aegis/security/crypto/SodiumCryptoProvider';
import type { EncryptedVaultContainer } from '@aegis/security/crypto/types';
import { exportEncryptedVault, importEncryptedVault } from '@aegis/security/export/vaultExport';
import { generateSecureId } from '@aegis/lib/security/ids';
import { generateTotp } from '@aegis/domain/totp/totpEngine';
import { generatePassword } from '@aegis/domain/generator/secretGenerator';
import {
  DEFAULT_VAULT_SETTINGS,
  type DecryptedVaultDomain,
  type LoginPayload,
  type PasswordHistoryEntry,
  type ThemeMode,
  type VaultItemEnvelope,
} from '@aegis/domain/vault/types';
import {
  ITEM_TYPE_LABELS,
  type PaletteMode,
} from '../components/types';
import { doesUrlMatchOrigin, isAllowedAutofillOrigin } from '../lib/domainMatch';
import {
  getEffectiveContentOrigin,
  isExtensionPageSender,
  normalizeDomainHost,
  normalizeLockMode,
  normalizePaletteMode,
  normalizeThemeMode,
  rebuildDomainHashIndex,
  sessionGet,
  sessionRemove,
  sessionSet,
  type LockMode,
} from '../lib/background/sessionAndDomainIndex';
import {
  computeCategoryCounts,
  getPendingIds,
  keepPendingItems,
  PENDING_IDS_KEY,
  recordItemUsage,
} from '../lib/background/itemSummaries';
import {
  buildHealthSummary,
  dedupeExternalImportItems,
  normalizeExternalImportItems,
} from '../lib/background/healthAndImportHelpers';
import {
  clearClipboardIfOurs,
  CLIPBOARD_ALARM,
  EXT_ONLY_MESSAGE_TYPES,
  scheduleClipboardClear,
  type ExtensionLoginSummary,
  type ExtensionMessage,
} from '../lib/background/messages';
import {
  handleGetFullItem,
  handleGetItemDetail,
  handleGetMatches,
  handleHasMatchForOrigin,
  handleListItems,
  handleListOtherItems,
  handleSearchLogins,
} from '../lib/background/queryHandlers';
export type { ExtensionLoginSummary, ExtensionMessage };

import { createEncryptedVault, decryptVaultPayloadWithKey, reencryptVaultPayload, unlockEncryptedVault } from '@aegis/security/crypto/vaultCrypto';
import { FORMAT_VERSION, CRYPTO_PROFILE } from '@aegis/security/serialization/vaultSerializer';
const PIN_KDF_PARAMS = { algorithm: 'argon2id' as const, memoryCost: 67108864, timeCost: 3, parallelism: 1 };
const VAULT_STORAGE_KEY = 'aegis_ext_encrypted_vault_v1';
const AUTO_LOCK_ALARM = 'aegis_ext_auto_lock';
const LOCK_MODE_STORAGE_KEY = 'aegis_ext_lock_mode_v1';
const THEME_STORAGE_KEY = 'aegis_ext_theme_v1';
const PALETTE_STORAGE_KEY = 'aegis_ext_palette_v1';
const CARD_TYPES: ReadonlySet<string> = new Set(['credit_card', 'debit_card']);
const NOTE_TYPES: ReadonlySet<string> = new Set(['secure_note']);
let currentLockMode: LockMode = '5m';
let currentTheme: ThemeMode = 'dark';
let currentPalette: PaletteMode = 'luma';
const DEFAULT_AUTO_LOCK_MINUTES = 10;
const PIN_SESSION_KEY = 'aegis_ext_pin_wrap_v1';
const PIN_ATTEMPTS_KEY = 'aegis_ext_pin_attempts_v1';
const PENDING_CAPTURE_KEY = 'aegis_ext_pending_capture_v1';
const PENDING_CAPTURE_TTL_MS = 15_000;
const SESSION_KEY = 'aegis_ext_unlocked_session_v1';
const MAX_PIN_ATTEMPTS = 5;
const LOGIN_TYPES: ReadonlySet<string> = new Set(['login', 'email', 'application', 'bank_login']);
const PIN_DELAYS_MS = [0, 1000, 2000, 5000, 10000];

let pinLockoutUntil = 0;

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
    if (EXT_ONLY_MESSAGE_TYPES.has(msg.type) && !isExtSender) {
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
        return handleListItems(inMemoryDomain, msg.category, msg.query, msg.sort, msg.limit);
      }

      case 'GET_FULL_ITEM': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        await resetAutoLockAlarm();
        return handleGetFullItem(inMemoryDomain, msg.id);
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
        return buildHealthSummary(inMemoryDomain, LOGIN_TYPES);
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
        const parsed = normalizeExternalImportItems(msg.fileContent);
        const now = new Date().toISOString();
        const importedLogins = parsed.items;

        if (msg.mode === 'merge' && inMemoryDomain && inMemoryVaultKey) {
          const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
          const container = stored[VAULT_STORAGE_KEY] as EncryptedVaultContainer | undefined;
          if (!container) return { ok: false, error: 'No vault found.' };
          const { toAdd, skippedCount } = dedupeExternalImportItems(
            inMemoryDomain.items,
            importedLogins
          );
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
        const hasPin = Boolean(await sessionGet(PIN_SESSION_KEY));
        return handleHasMatchForOrigin(inMemoryDomain, hasPin, sender);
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
        await resetAutoLockAlarm();
        return handleGetMatches(inMemoryDomain, LOGIN_TYPES, effectiveOrigin);
      }

      case 'SEARCH_LOGINS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [] };
        await resetAutoLockAlarm();
        return handleSearchLogins(inMemoryDomain, LOGIN_TYPES, msg.query, msg.filter, msg.limit);
      }

      case 'GET_ITEM_DETAIL': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        await resetAutoLockAlarm();
        return handleGetItemDetail(inMemoryDomain, msg.id);
      }

      case 'LIST_OTHER_ITEMS': {
        if (!inMemoryDomain) return { ok: false, locked: true, results: [] };
        await resetAutoLockAlarm();
        return handleListOtherItems(
          inMemoryDomain,
          msg.category,
          msg.category === 'cards' ? CARD_TYPES : NOTE_TYPES,
          msg.query
        );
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
