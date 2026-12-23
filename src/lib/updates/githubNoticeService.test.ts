import { describe, it, expect, beforeEach } from 'vitest';
import {
  CURRENT_APP_VERSION,
  NOTICE_SYNC_INTERVAL_MS,
  UPDATE_CHECK_INTERVAL_MS,
  buildLinuxUpdateCommand,
  canShowNoticeToday,
  isNewerVersion,
  isNoticeUnseen,
  markNoticeSeen,
  markNoticeShownToday,
  shouldCheckNotice,
  shouldCheckUpdate,
  isBackgroundGithubSyncEnabled,
  setBackgroundGithubSyncEnabled,
} from './githubNoticeService';

describe('githubNoticeService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('compares semantic versions accurately', () => {
    expect(isNewerVersion('v99.0.0', CURRENT_APP_VERSION)).toBe(true);
    expect(isNewerVersion(CURRENT_APP_VERSION, CURRENT_APP_VERSION)).toBe(false);
    expect(isNewerVersion('v1.0.9', '1.0.8')).toBe(true);
    expect(isNewerVersion('1.1.0', '1.0.9')).toBe(true);
    expect(isNewerVersion('v1.0.0', '1.0.0')).toBe(false);
    expect(isNewerVersion('0.9.9', '1.0.0')).toBe(false);
  });

  it('tracks unseen notice IDs cleanly', () => {
    expect(isNoticeUnseen('notice-v2')).toBe(true);
    markNoticeSeen('notice-v2');
    expect(isNoticeUnseen('notice-v2')).toBe(false);
    expect(isNoticeUnseen('notice-v3')).toBe(true);
  });

  it('enforces 6h notice sync and 6h update check intervals', () => {
    expect(NOTICE_SYNC_INTERVAL_MS).toBe(6 * 60 * 60 * 1000);
    expect(UPDATE_CHECK_INTERVAL_MS).toBe(6 * 60 * 60 * 1000);
    const now = 1_700_000_000_000;
    expect(shouldCheckNotice(now)).toBe(true);
    expect(shouldCheckUpdate(now)).toBe(true);

    localStorage.setItem('aegis_notice_last_checked_at', String(now));
    localStorage.setItem('aegis_update_last_checked_at', String(now));

    expect(shouldCheckNotice(now + NOTICE_SYNC_INTERVAL_MS - 1000)).toBe(false);
    expect(shouldCheckNotice(now + NOTICE_SYNC_INTERVAL_MS)).toBe(true);

    expect(shouldCheckUpdate(now + UPDATE_CHECK_INTERVAL_MS - 1000)).toBe(false);
    expect(shouldCheckUpdate(now + UPDATE_CHECK_INTERVAL_MS)).toBe(true);
  });

  it('shows developer notice at most once per calendar day when unseen', () => {
    const day1 = new Date(2026, 11, 19, 10, 0, 0);
    const day2 = new Date(2026, 11, 20, 9, 0, 0);
    expect(canShowNoticeToday('notice-daily', day1)).toBe(true);
    markNoticeShownToday(day1);
    expect(canShowNoticeToday('notice-daily', day1)).toBe(false);
    expect(canShowNoticeToday('notice-daily', day2)).toBe(true);
  });

  it('builds 1-line direct Linux update commands for Arch, Debian, and Fedora', () => {
    expect(buildLinuxUpdateCommand('1.0.10', 'arch')).toBe(
      'curl -fLo /tmp/aegisvault.pkg.tar.zst https://github.com/krrish1411/AegisVault/releases/download/v1.0.10/AegisVault_1.0.10_Arch_Linux_x86_64.pkg.tar.zst && sudo pacman -U /tmp/aegisvault.pkg.tar.zst; rm -f /tmp/aegisvault.pkg.tar.zst'
    );
    expect(buildLinuxUpdateCommand('1.0.10', 'fedora')).toBe(
      'curl -fLo /tmp/aegisvault.rpm https://github.com/krrish1411/AegisVault/releases/download/v1.0.10/AegisVault_1.0.10_Linux_x86_64.rpm && sudo dnf install -y /tmp/aegisvault.rpm; rm -f /tmp/aegisvault.rpm'
    );
    expect(buildLinuxUpdateCommand('1.0.10', 'debian')).toBe(
      'curl -fLo /tmp/aegisvault.deb https://github.com/krrish1411/AegisVault/releases/download/v1.0.10/AegisVault_1.0.10_Linux_amd64.deb && sudo apt install -y /tmp/aegisvault.deb; rm -f /tmp/aegisvault.deb'
    );
  });

  it('defaults background GitHub sync to on (true) and allows opting out', () => {
    expect(isBackgroundGithubSyncEnabled()).toBe(true);
    setBackgroundGithubSyncEnabled(false);
    expect(isBackgroundGithubSyncEnabled()).toBe(false);
    setBackgroundGithubSyncEnabled(true);
    expect(isBackgroundGithubSyncEnabled()).toBe(true);
  });
});
