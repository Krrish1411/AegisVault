import { describe, it, expect, vi, afterEach } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { getPlatformCapabilities } from './capabilities';

describe('getPlatformCapabilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it('detects Web Browser capabilities by default in JSDOM', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('web');

    const caps = getPlatformCapabilities();
    expect(caps.isWebBrowser).toBe(true);
    expect(caps.isAndroidNative).toBe(false);
    expect(caps.isTauriDesktop).toBe(false);
    expect(caps.supportsKeyboardShortcuts).toBe(true);
    expect(caps.supportsAndroidAutofill).toBe(false);
    expect(caps.supportsPwaInstall).toBe(true);
  });

  it('disables desktop keyboard shortcuts & browser extension hints on Android Native', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');

    const caps = getPlatformCapabilities();
    expect(caps.isAndroidNative).toBe(true);
    expect(caps.supportsKeyboardShortcuts).toBe(false);
    expect(caps.supportsAndroidAutofill).toBe(true);
    expect(caps.supportsAndroidBiometricKeystore).toBe(true);
    expect(caps.supportsBrowserExtension).toBe(false);
    expect(caps.supportsPwaInstall).toBe(false);
  });

  it('detects Tauri Desktop and disables Android/PWA-only features', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('web');
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};

    const caps = getPlatformCapabilities();
    expect(caps.isTauriDesktop).toBe(true);
    expect(caps.supportsKeyboardShortcuts).toBe(true);
    expect(caps.supportsAndroidAutofill).toBe(false);
    expect(caps.supportsPwaInstall).toBe(false);
  });
});
