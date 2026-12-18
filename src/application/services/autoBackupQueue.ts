import { Capacitor } from '@capacitor/core';
import { getPlatformCapabilities } from '@/lib/platform/capabilities';

export const DEFAULT_AUTO_BACKUP_DAYS = 7;
export const AUTO_BACKUP_ENABLED_KEY = 'aegisvault_auto_backup_enabled';
export const AUTO_BACKUP_MAX_FILES_KEY = 'aegisvault_auto_backup_max_files';

export type AutoBackupFlushReason = 'lock' | 'close' | 'background' | 'manual';

interface PendingAutoBackup {
  encryptedJson: string;
  stateSig: string;
  stagedAt: number;
}

let pendingBackup: PendingAutoBackup | null = null;
let lastFlushedSig: string | null = null;
let flushInFlight: Promise<boolean> | null = null;

export function isAutoBackupEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  const raw = localStorage.getItem(AUTO_BACKUP_ENABLED_KEY);
  return raw === null ? true : raw === 'true';
}

export function setAutoBackupEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(AUTO_BACKUP_ENABLED_KEY, enabled ? 'true' : 'false');
}

export function getAutoBackupMaxDays(): number {
  if (typeof localStorage === 'undefined') return DEFAULT_AUTO_BACKUP_DAYS;
  const raw = Number(localStorage.getItem(AUTO_BACKUP_MAX_FILES_KEY));
  if (!Number.isFinite(raw) || raw < 5) return DEFAULT_AUTO_BACKUP_DAYS;
  return Math.min(30, Math.max(5, Math.round(raw)));
}

export function setAutoBackupMaxDays(days: number): void {
  if (typeof localStorage === 'undefined') return;
  const clamped = Math.min(30, Math.max(5, Math.round(days)));
  localStorage.setItem(AUTO_BACKUP_MAX_FILES_KEY, String(clamped));
}

export function getTodayAutoBackupFilename(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `AegisVault-AutoBackup-${yyyy}-${mm}-${dd}.aegisvault`;
}

/**
 * Stage an encrypted `.aegisvault` snapshot in RAM for rolling daily flush.
 * Skips if auto-backup is disabled or if the state signature hasn't changed.
 */
export function stageEncryptedAutoBackup(encryptedJson: string, stateSig: string): void {
  if (!isAutoBackupEnabled()) return;
  if (!encryptedJson || stateSig === lastFlushedSig) return;
  pendingBackup = {
    encryptedJson,
    stateSig,
    stagedAt: Date.now(),
  };
}

/**
 * Flush any pending encrypted auto-backup to the native Desktop or Android folder.
 * Web Browser skips automatic background writes (browser security prevents silent folder writes).
 */
export async function flushPendingAutoBackup(reason: AutoBackupFlushReason): Promise<boolean> {
  if (flushInFlight) return flushInFlight;
  if (!pendingBackup) return false;
  if (!isAutoBackupEnabled() && reason !== 'manual') return false;

  const caps = getPlatformCapabilities();
  if (caps.isWebBrowser && reason !== 'manual') {
    return false;
  }

  const snapshot = pendingBackup;
  if (snapshot.stateSig === lastFlushedSig && reason !== 'manual') {
    pendingBackup = null;
    return false;
  }

  flushInFlight = (async () => {
    try {
      const fileName = getTodayAutoBackupFilename();
      const maxKeep = getAutoBackupMaxDays();

      if (caps.isTauriDesktop) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('save_rolling_backup', {
          filename: fileName,
          content: snapshot.encryptedJson,
          maxKeep,
        });
        lastFlushedSig = snapshot.stateSig;
        pendingBackup = null;
        return true;
      }

      if (caps.isAndroidNative) {
        const plugins = (Capacitor as unknown as {
          Plugins?: Record<string, {
            saveRollingBackup?: (opts: { filename: string; content: string; maxKeep: number }) => Promise<unknown>;
          }>;
        }).Plugins;
        if (plugins?.AegisFileShare?.saveRollingBackup) {
          await plugins.AegisFileShare.saveRollingBackup({
            filename: fileName,
            content: snapshot.encryptedJson,
            maxKeep,
          });
          lastFlushedSig = snapshot.stateSig;
          pendingBackup = null;
          return true;
        }
      }

      return false;
    } catch {
      return false;
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
}

export function clearPendingAutoBackup(): void {
  pendingBackup = null;
  lastFlushedSig = null;
}
