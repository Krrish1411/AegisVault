import { describe, it, expect, beforeEach } from 'vitest';
import {
  CURRENT_APP_VERSION,
  NOTICE_SYNC_INTERVAL_MS,
  UPDATE_CHECK_INTERVAL_MS,
  isNewerVersion,
  isNoticeUnseen,
  markNoticeSeen,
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
    expect(isNewerVersion('v1.0.4', CURRENT_APP_VERSION)).toBe(true);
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

  it('enforces 6h notice sync and 1h update check intervals', () => {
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

  it('defaults background GitHub sync to on (true) and allows opting out', () => {
    expect(isBackgroundGithubSyncEnabled()).toBe(true);
    setBackgroundGithubSyncEnabled(false);
    expect(isBackgroundGithubSyncEnabled()).toBe(false);
    setBackgroundGithubSyncEnabled(true);
    expect(isBackgroundGithubSyncEnabled()).toBe(true);
  });
});
