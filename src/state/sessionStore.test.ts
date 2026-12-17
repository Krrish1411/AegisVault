import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useSessionStore } from './sessionStore';

describe('useSessionStore', () => {
  beforeEach(() => {
    useSessionStore.getState().reset();
  });

  it('should start with uninitialized status', () => {
    expect(useSessionStore.getState().status).toBe('uninitialized');
    expect(useSessionStore.getState().vaultName).toBeNull();
  });

  it('should unlock session and update vaultName', () => {
    useSessionStore.getState().unlock('My Vault');
    expect(useSessionStore.getState().status).toBe('unlocked');
    expect(useSessionStore.getState().vaultName).toBe('My Vault');
  });

  it('should lock session and retain vaultName metadata', () => {
    useSessionStore.getState().unlock('Work Vault');
    useSessionStore.getState().lock();
    expect(useSessionStore.getState().status).toBe('locked');
    expect(useSessionStore.getState().vaultName).toBe('Work Vault');
  });

  it('should update autoLockMinutes', () => {
    useSessionStore.getState().setAutoLockMinutes(15);
    expect(useSessionStore.getState().autoLockMinutes).toBe(15);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should record activity timestamp when forced or after throttle window', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    useSessionStore.getState().reset();
    const initial = useSessionStore.getState().lastActiveTimestamp;

    // Within 5000ms throttle window: ignored unless forced
    vi.advanceTimersByTime(1000);
    useSessionStore.getState().recordActivity();
    expect(useSessionStore.getState().lastActiveTimestamp).toBe(initial);

    // Forced update bypasses throttle immediately
    useSessionStore.getState().recordActivity(true);
    const forcedTs = useSessionStore.getState().lastActiveTimestamp;
    expect(forcedTs).toBe(initial + 1000);

    // After 5000ms throttle window: normal call updates timestamp
    vi.advanceTimersByTime(5000);
    useSessionStore.getState().recordActivity();
    expect(useSessionStore.getState().lastActiveTimestamp).toBe(forcedTs + 5000);
  });
});
