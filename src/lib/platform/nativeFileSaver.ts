import { Capacitor, registerPlugin } from '@capacitor/core';
import { createTrackedBlobUrl, revokeTrackedBlobUrl } from '@/lib/security/blobUrlRegistry';
import { beginSystemDialog, endSystemDialog } from '@/lib/platform/systemDialogGuard';

interface AegisFileShareNative {
  shareTextFile(opts: { filename: string; content: string; mimeType?: string }): Promise<{ success: boolean }>;
  shareBackupFile(opts: { filename: string; content: string; mimeType?: string }): Promise<{ success: boolean }>;
  saveToDownloads(opts: { filename: string; content: string; mimeType?: string }): Promise<{ success: boolean; folderPath: string; filePath: string }>;
  saveRollingBackup(opts: { filename: string; content: string; maxKeep: number }): Promise<{ folderPath: string; filePath: string }>;
}

const AegisFileShare = registerPlugin<AegisFileShareNative>('AegisFileShare');

export interface SavedFileResult {
  readonly mode: 'tauri' | 'android' | 'web';
  readonly path?: string;
}

export async function saveVaultFile(
  subdir: string,
  filename: string,
  content: string,
  mimeType = 'application/json'
): Promise<SavedFileResult> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const savedPath = await invoke<string>('save_vault_file', { subdir, filename, content });
    return { mode: 'tauri', path: savedPath };
  }

  if (Capacitor.isNativePlatform()) {
    beginSystemDialog();
    try {
      await AegisFileShare.shareBackupFile({ filename, content, mimeType });
      return { mode: 'android' };
    } finally {
      endSystemDialog();
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = createTrackedBlobUrl(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  beginSystemDialog(15_000);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => revokeTrackedBlobUrl(url), 1000);
  return { mode: 'web' };
}

export async function saveFileToDownloads(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<SavedFileResult> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const savedPath = await invoke<string>('save_vault_file', { subdir: 'recovery', filename, content });
    return { mode: 'tauri', path: savedPath };
  }

  if (Capacitor.isNativePlatform()) {
    const res = await AegisFileShare.saveToDownloads({
      filename,
      content,
      mimeType: mimeType.split(';')[0] || 'text/plain',
    });
    return { mode: 'android', path: res.filePath };
  }

  const blob = new Blob([content], { type: mimeType });
  const url = createTrackedBlobUrl(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  beginSystemDialog(15_000);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => revokeTrackedBlobUrl(url), 1000);
  return { mode: 'web', path: filename };
}

export async function saveRollingBackup(
  filename: string,
  content: string,
  maxKeep: number
): Promise<SavedFileResult> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    const folderPath = await invoke<string>('save_rolling_backup', { filename, content, maxKeep });
    return { mode: 'tauri', path: folderPath };
  }

  if (Capacitor.isNativePlatform()) {
    const res = await AegisFileShare.saveRollingBackup({ filename, content, maxKeep });
    return { mode: 'android', path: res.folderPath };
  }

  // Web/PWA must never auto-download rolling backups
  return { mode: 'web' };
}

export async function openBackupFolder(path?: string): Promise<void> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('open_backup_folder', { path: path ?? null });
  }
}
