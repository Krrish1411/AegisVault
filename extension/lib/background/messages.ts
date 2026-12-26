import type { ThemeMode, VaultItemType } from '@aegis/domain/vault/types';
import type { PaletteMode, SortMode, VaultCategory } from '../../components/types';
import { sha256Hex } from '../clipboardHash';
import { sessionGet, sessionRemove, sessionSet, type LockMode } from './sessionAndDomainIndex';

export const CLIPBOARD_ALARM = 'aegis_ext_clear_clipboard';
export const CLIPBOARD_HASH_KEY = 'aegis_ext_clipboard_hash_v1';
export const CLIPBOARD_CLEAR_MS = 30_000;

export const EXT_ONLY_MESSAGE_TYPES: ReadonlySet<ExtensionMessage['type']> = new Set([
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

/** Keeps a hash of what was copied, never the value, and clears after 30 seconds. */
export async function scheduleClipboardClear(value: string): Promise<void> {
  await sessionSet(CLIPBOARD_HASH_KEY, await sha256Hex(value));
  browser.alarms.create(CLIPBOARD_ALARM, { when: Date.now() + CLIPBOARD_CLEAR_MS });
}

export async function clearClipboardIfOurs(): Promise<void> {
  const hash = await sessionGet<string>(CLIPBOARD_HASH_KEY);
  if (!hash) return;
  await sessionRemove([CLIPBOARD_HASH_KEY]);

  const offscreen = (
    globalThis as unknown as {
      chrome?: {
        offscreen?: {
          createDocument: (o: { url: string; reasons: string[]; justification: string }) => Promise<void>;
          closeDocument: () => Promise<void>;
        };
      };
    }
  ).chrome?.offscreen;

  if (offscreen) {
    await offscreen
      .createDocument({
        url: 'offscreen.html',
        reasons: ['CLIPBOARD'],
        justification: 'Clear a copied password from the clipboard after 30 seconds',
      })
      .catch(() => undefined);
    try {
      await browser.runtime.sendMessage({ type: 'OFFSCREEN_CLEAR_CLIPBOARD', hash });
    } finally {
      await offscreen.closeDocument().catch(() => undefined);
    }
    return;
  }

  try {
    const current = await navigator.clipboard.readText();
    if ((await sha256Hex(current)) === hash) await navigator.clipboard.writeText('');
  } catch {
    // Nothing more can be done without the permission
  }
}
