import { Capacitor } from '@capacitor/core';
import { saveRollingBackup } from '@/lib/platform/nativeFileSaver';

const AUTO_BACKUP_ENABLED_KEY = 'aegisvault_auto_backup_enabled';
const AUTO_BACKUP_DAYS_KEY = 'aegisvault_auto_backup_days';
export const AUTO_BACKUP_LAST_AT_KEY = 'aegisvault_last_auto_backup_at';
export const MANUAL_BACKUP_LAST_AT_KEY = 'aegisvault_last_backup_at';
export const BACKUP_UPDATED_EVENT = 'aegisvault:backup-updated';
const AUTO_BACKUP_LAST_PATH_KEY = 'aegisvault_last_auto_backup_path';
const AUTO_BACKUP_LAST_ERROR_KEY = 'aegisvault_last_auto_backup_error';

export function notifyBackupUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BACKUP_UPDATED_EVENT));
  }
}

export interface AutoBackupFlushResult {
  readonly ok: boolean;
  readonly skipped?: boolean;
  readonly filename?: string;
  readonly path?: string;
  readonly error?: string;
}

/**
 * In-memory staging buffer holding ONLY the already-encrypted
 * EncryptedVaultContainer JSON string (Master Password + 24-word Recovery Phrase).
 * Cleared immediately after a successful flush or explicit wipe.
 */
let stagedEncryptedJson: string | null = null;
let flushInFlight: Promise<AutoBackupFlushResult> | null = null;

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isAndroidNativeRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isSilentAutoBackupSupported(): boolean {
  return isTauriRuntime() || isAndroidNativeRuntime();
}

export function isAutoBackupEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoBackupEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_BACKUP_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getAutoBackupMaxDays(): number {
  try {
    const parsed = Number(localStorage.getItem(AUTO_BACKUP_DAYS_KEY));
    if (parsed === 3 || parsed === 7 || parsed === 14) return parsed;
    return 7;
  } catch {
    return 7;
  }
}

export function setAutoBackupMaxDays(days: number): void {
  const clamped = days === 3 || days === 14 ? days : 7;
  try {
    localStorage.setItem(AUTO_BACKUP_DAYS_KEY, String(clamped));
  } catch {
    // Ignore
  }
}

export function getLastAutoBackupMeta(): {
  lastAt: string | null;
  lastPath: string | null;
  lastError: string | null;
} {
  try {
    return {
      lastAt: localStorage.getItem(AUTO_BACKUP_LAST_AT_KEY),
      lastPath: localStorage.getItem(AUTO_BACKUP_LAST_PATH_KEY),
      lastError: localStorage.getItem(AUTO_BACKUP_LAST_ERROR_KEY),
    };
  } catch {
    return { lastAt: null, lastPath: null, lastError: null };
  }
}

export function getLocalBackupDateStamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayAutoBackupFilename(now = new Date()): string {
  return `AegisVault_AutoBackup_${getLocalBackupDateStamp(now)}.aegisvault`;
}

/**
 * Stages the exact EncryptedVaultContainer JSON string in RAM.
 * Safe because it is already encrypted with Argon2id + XChaCha20-Poly1305
 * (Master Password + 24-word BIP-39 Recovery Phrase).
 */
export function stageEncryptedAutoBackup(encryptedContainerJson: string): void {
  if (!encryptedContainerJson || encryptedContainerJson.trim().length < 20) return;
  stagedEncryptedJson = encryptedContainerJson;
}

export function hasStagedAutoBackup(): boolean {
  return stagedEncryptedJson !== null;
}

export function clearStagedAutoBackup(): void {
  stagedEncryptedJson = null;
}

/**
 * Flushes the staged encrypted vault to local storage:
 * - Desktop (Tauri): ~/Documents/AegisVault/Auto-Backups/AegisVault_AutoBackup_YYYY-MM-DD.aegisvault
 * - Android (Capacitor): Downloads/AegisVault/AegisVault_AutoBackup_YYYY-MM-DD.aegisvault
 * - Web/PWA: Always skipped (NEVER auto-downloads in a browser).
 */
export async function flushPendingAutoBackup(
  reason: 'lock' | 'close' | 'background' | 'manual'
): Promise<AutoBackupFlushResult> {
  if (flushInFlight) {
    return flushInFlight;
  }

  const run = async (): Promise<AutoBackupFlushResult> => {
    // Never spam browser downloads on Web/PWA
    if (!isSilentAutoBackupSupported()) {
      return { ok: false, skipped: true };
    }

    if (reason !== 'manual' && !isAutoBackupEnabled()) {
      return { ok: false, skipped: true };
    }

    const payload = stagedEncryptedJson;
    if (!payload) {
      return { ok: false, skipped: true };
    }

    const filename = getTodayAutoBackupFilename();
    const maxKeep = getAutoBackupMaxDays();

    try {
      const saved = await saveRollingBackup(filename, payload, maxKeep);
      const nowIso = new Date().toISOString();
      try {
        localStorage.setItem(AUTO_BACKUP_LAST_AT_KEY, nowIso);
        localStorage.setItem(MANUAL_BACKUP_LAST_AT_KEY, nowIso);
        if (saved.path) {
          localStorage.setItem(AUTO_BACKUP_LAST_PATH_KEY, saved.path);
        }
        localStorage.removeItem(AUTO_BACKUP_LAST_ERROR_KEY);
      } catch {
        // Non-fatal metadata write failure
      }
      notifyBackupUpdated();

      // Only wipe staged buffer on lock/close so backgrounding keeps it available if user edits later
      if (reason === 'lock' || reason === 'close') {
        stagedEncryptedJson = null;
      }

      return {
        ok: true,
        filename,
        ...(saved.path !== undefined ? { path: saved.path } : {}),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      try {
        localStorage.setItem(AUTO_BACKUP_LAST_ERROR_KEY, message);
      } catch {
        // Ignore
      }
      return { ok: false, filename, error: message };
    }
  };

  flushInFlight = run().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}
