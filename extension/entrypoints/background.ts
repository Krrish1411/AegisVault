import { cryptoProvider } from '@aegis/security/crypto/SodiumCryptoProvider';
import { createEncryptedVault, unlockEncryptedVault } from '@aegis/security/crypto/vaultCrypto';
import { importEncryptedVault } from '@aegis/security/export/vaultExport';
import { generateTotp } from '@aegis/domain/totp/totpEngine';
import { generatePassword } from '@aegis/domain/generator/secretGenerator';
import type { DecryptedVaultDomain, LoginPayload } from '@aegis/domain/vault/types';
import { doesUrlMatchOrigin, isAllowedAutofillOrigin } from '../lib/domainMatch';

const VAULT_STORAGE_KEY = 'aegis_ext_encrypted_vault_v1';
const AUTO_LOCK_ALARM = 'aegis_ext_auto_lock';
const AUTO_LOCK_MINUTES = 10;

// Strictly in-memory session state (NEVER persisted to chrome.storage or localStorage)
let inMemoryVaultKey: Uint8Array | null = null;
let inMemoryDomain: DecryptedVaultDomain | null = null;

function lockVault(): void {
  if (inMemoryVaultKey) {
    cryptoProvider.memzero(inMemoryVaultKey);
    inMemoryVaultKey = null;
  }
  inMemoryDomain = null;
  void browser.alarms.clear(AUTO_LOCK_ALARM);
}

function resetAutoLockAlarm(): void {
  void browser.alarms.clear(AUTO_LOCK_ALARM).then(() => {
    browser.alarms.create(AUTO_LOCK_ALARM, { delayInMinutes: AUTO_LOCK_MINUTES });
  });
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
  | { type: 'GET_MATCHES'; origin: string }
  | { type: 'SEARCH_LOGINS'; query: string }
  | { type: 'GET_CREDENTIALS'; id: string; origin?: string }
  | { type: 'GET_TOTP'; id: string }
  | { type: 'GENERATE_PASSWORD'; length?: number };

export default defineBackground(() => {
  browser.idle.setDetectionInterval(AUTO_LOCK_MINUTES * 60);

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === AUTO_LOCK_ALARM) {
      lockVault();
    }
  });

  browser.idle.onStateChanged.addListener((state) => {
    if (state === 'locked') {
      lockVault();
    }
  });

  browser.runtime.onMessage.addListener((msg: ExtensionMessage, _sender, sendResponse) => {
    void handleMessage(msg).then(sendResponse);
    return true;
  });
});

async function handleMessage(msg: ExtensionMessage): Promise<unknown> {
  try {
    switch (msg.type) {
      case 'GET_STATUS': {
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const hasVault = Boolean(stored[VAULT_STORAGE_KEY]);
        const isUnlocked = Boolean(inMemoryVaultKey && inMemoryDomain);
        if (isUnlocked) resetAutoLockAlarm();
        return {
          ok: true,
          hasVault,
          isUnlocked,
          vaultName: inMemoryDomain?.metadata.name ?? 'AegisVault',
          itemCount: inMemoryDomain?.items.filter((i) => !i.archived).length ?? 0,
        };
      }

      case 'IMPORT_BACKUP': {
        const imported = await importEncryptedVault(msg.backupJson, msg.backupPassword);
        const {
          bundledAttachments: _b,
          restoredAttachmentBlobs: _r,
          ...cleanDomain
        } = imported;
        const { container, vaultKey } = await createEncryptedVault(msg.backupPassword, cleanDomain);
        await browser.storage.local.set({ [VAULT_STORAGE_KEY]: container });
        lockVault();
        inMemoryVaultKey = vaultKey;
        inMemoryDomain = cleanDomain;
        resetAutoLockAlarm();
        return { ok: true, vaultName: cleanDomain.metadata.name };
      }

      case 'UNLOCK': {
        const stored = await browser.storage.local.get(VAULT_STORAGE_KEY);
        const container = stored[VAULT_STORAGE_KEY];
        if (!container) {
          return { ok: false, error: 'No vault imported yet. Import a .aegisvault backup first.' };
        }
        const { domain, vaultKey } = await unlockEncryptedVault(msg.masterPassword, container);
        lockVault();
        inMemoryVaultKey = vaultKey;
        inMemoryDomain = domain;
        resetAutoLockAlarm();
        return { ok: true, vaultName: domain.metadata.name };
      }

      case 'LOCK': {
        lockVault();
        return { ok: true };
      }

      case 'GET_MATCHES': {
        if (!inMemoryDomain) return { ok: false, locked: true, matches: [] };
        if (!isAllowedAutofillOrigin(msg.origin)) {
          return { ok: true, matches: [], insecureOrigin: true };
        }
        resetAutoLockAlarm();
        const matches: ExtensionLoginSummary[] = [];
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
            continue;
          }
          const payload = (item.payload ?? {}) as Partial<LoginPayload>;
          const urls = payload.urls ?? [];
          if (urls.some((u) => doesUrlMatchOrigin(u, msg.origin))) {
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
        resetAutoLockAlarm();
        const q = msg.query.trim().toLowerCase();
        const results: ExtensionLoginSummary[] = [];
        for (const item of inMemoryDomain.items) {
          if (item.archived) continue;
          if (item.type !== 'login' && item.type !== 'email' && item.type !== 'application' && item.type !== 'bank_login') {
            continue;
          }
          const payload = (item.payload ?? {}) as Partial<LoginPayload>;
          const username = payload.username ?? '';
          const urls = payload.urls ?? [];
          if (
            !q ||
            item.title.toLowerCase().includes(q) ||
            username.toLowerCase().includes(q) ||
            urls.some((u) => u.toLowerCase().includes(q))
          ) {
            results.push({
              id: item.id,
              title: item.title,
              username,
              hasTotp: Boolean(payload.totpSecret),
              urls,
            });
          }
          if (results.length >= 25) break;
        }
        return { ok: true, results };
      }

      case 'GET_CREDENTIALS': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        if (msg.origin && !isAllowedAutofillOrigin(msg.origin)) {
          return { ok: false, error: 'Refused: insecure or untrusted origin' };
        }
        resetAutoLockAlarm();
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        if (!item) return { ok: false, error: 'Item not found' };
        const payload = (item.payload ?? {}) as Partial<LoginPayload>;
        if (msg.origin && !(payload.urls ?? []).some((u) => doesUrlMatchOrigin(u, msg.origin!))) {
          return { ok: false, error: 'Origin mismatch' };
        }
        return {
          ok: true,
          username: payload.username ?? '',
          password: payload.password ?? '',
        };
      }

      case 'GET_TOTP': {
        if (!inMemoryDomain) return { ok: false, locked: true };
        resetAutoLockAlarm();
        const item = inMemoryDomain.items.find((i) => i.id === msg.id && !i.archived);
        const secret = (item?.payload as Partial<LoginPayload> | undefined)?.totpSecret;
        if (!secret) return { ok: false, error: 'No 2FA secret configured' };
        const res = await generateTotp(secret);
        return { ok: true, code: res.code, secondsRemaining: res.secondsRemaining };
      }

      case 'GENERATE_PASSWORD': {
        const pwd = generatePassword({
          length: msg.length ?? 20,
          uppercase: true,
          lowercase: true,
          numbers: true,
          symbols: true,
          excludeAmbiguous: true,
        });
        return { ok: true, password: pwd };
      }
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Extension operation failed',
    };
  }
}
