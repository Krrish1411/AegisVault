import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  clearStagedAutoBackup,
  flushPendingAutoBackup,
  getTodayAutoBackupFilename,
  setAutoBackupEnabled,
  stageEncryptedAutoBackup,
} from './autoBackupQueue';

const saveRollingBackupMock = vi.fn();

vi.mock('@/lib/platform/nativeFileSaver', () => ({
  saveRollingBackup: (...args: unknown[]) => saveRollingBackupMock(...args),
}));

describe('autoBackupQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStagedAutoBackup();
    localStorage.clear();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it('formats today auto-backup filename using local date', () => {
    const sample = new Date(2026, 11, 19, 23, 59, 0);
    expect(getTodayAutoBackupFilename(sample)).toBe('AegisVault_AutoBackup_2026-12-19.aegisvault');
  });

  it('skips automatic flush on Web/PWA and never calls saveRollingBackup', async () => {
    stageEncryptedAutoBackup(JSON.stringify({ formatVersion: 2, payload: 'encrypted-test-blob' }));
    const res = await flushPendingAutoBackup('lock');
    expect(res).toEqual({ ok: false, skipped: true });
    expect(saveRollingBackupMock).not.toHaveBeenCalled();
  });

  it('flushes staged encrypted container on Tauri desktop with default 7-day retention and clears buffer on lock', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    saveRollingBackupMock.mockResolvedValueOnce({
      mode: 'tauri',
      path: '/home/user/Documents/AegisVault/Auto-Backups',
    });

    const encrypted = JSON.stringify({ formatVersion: 2, payload: 'encrypted-test-blob' });
    stageEncryptedAutoBackup(encrypted);

    const res = await flushPendingAutoBackup('lock');
    expect(res.ok).toBe(true);
    expect(saveRollingBackupMock).toHaveBeenCalledWith(
      getTodayAutoBackupFilename(),
      encrypted,
      7
    );
    expect(localStorage.getItem('aegisvault_last_auto_backup_at')).toBeTruthy();

    // Buffer should be cleared after lock flush
    saveRollingBackupMock.mockClear();
    const second = await flushPendingAutoBackup('lock');
    expect(second).toEqual({ ok: false, skipped: true });
    expect(saveRollingBackupMock).not.toHaveBeenCalled();
  });

  it('skips automatic flush when disabled, but still allows manual flush', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    setAutoBackupEnabled(false);
    const encrypted = JSON.stringify({ formatVersion: 2, payload: 'encrypted-test-blob' });
    stageEncryptedAutoBackup(encrypted);

    const autoRes = await flushPendingAutoBackup('background');
    expect(autoRes).toEqual({ ok: false, skipped: true });
    expect(saveRollingBackupMock).not.toHaveBeenCalled();

    saveRollingBackupMock.mockResolvedValueOnce({
      mode: 'tauri',
      path: '/home/user/Documents/AegisVault/Auto-Backups',
    });
    const manualRes = await flushPendingAutoBackup('manual');
    expect(manualRes.ok).toBe(true);
    expect(saveRollingBackupMock).toHaveBeenCalledTimes(1);
  });
});
