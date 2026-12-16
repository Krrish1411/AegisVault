import { Capacitor } from '@capacitor/core';

export interface PlatformCapabilities {
  readonly isAndroidNative: boolean;
  readonly isTauriDesktop: boolean;
  readonly isWebBrowser: boolean;
  readonly supportsKeyboardShortcuts: boolean;
  readonly supportsAndroidBiometricKeystore: boolean;
  readonly supportsAndroidAutofill: boolean;
  readonly supportsPwaInstall: boolean;
  readonly supportsBrowserExtension: boolean;
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const isNative = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();
  const isAndroidNative = isNative && platform === 'android';
  const isTauriDesktop =
    typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  const isWebBrowser = !isAndroidNative && !isTauriDesktop;

  return {
    isAndroidNative,
    isTauriDesktop,
    isWebBrowser,
    supportsKeyboardShortcuts: !isAndroidNative,
    supportsAndroidBiometricKeystore: isAndroidNative,
    supportsAndroidAutofill: isAndroidNative,
    supportsPwaInstall: isWebBrowser,
    supportsBrowserExtension: !isAndroidNative,
  };
}
