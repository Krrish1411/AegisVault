import { registerPlugin, Capacitor } from '@capacitor/core';

export interface BiometricAvailabilityResult {
  available: boolean;
  reason: string;
  biometryType: 'biometric' | 'fingerprint' | 'face' | 'none';
}

export interface BiometricPromptResult {
  success: boolean;
  error?: string;
  errorCode?: number;
}

export interface BiometricUnwrapResult {
  success: boolean;
  secretBase64?: string;
  invalidated?: boolean;
  error?: string;
  errorCode?: number;
}

export interface AutofillStatusResult {
  supported: boolean;
  enabled: boolean;
  syncedCount?: number;
}

export interface AegisBiometricPluginInterface {
  checkBiometricAvailability(): Promise<BiometricAvailabilityResult>;
  hasBiometricVaultKey(): Promise<{ configured: boolean }>;
  clearBiometricVaultKey(): Promise<{ success: boolean }>;
  wrapSecretWithBiometric(options: {
    secretBase64: string;
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<BiometricPromptResult>;
  unwrapSecretWithBiometric(options?: {
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<BiometricUnwrapResult>;
  checkAutofillStatus(): Promise<AutofillStatusResult>;
  openAutofillSettings(): Promise<{ success: boolean }>;
  bindAutofillAuthKey(): Promise<{ success: boolean; error?: string }>;
}

export const AegisBiometric = registerPlugin<AegisBiometricPluginInterface>('AegisBiometric', {
  web: {
    async checkBiometricAvailability() {
      // Standard browser environments lack hardware-bound AndroidKeyStore CryptoObject wrapping.
      return {
        available: false,
        reason: 'NATIVE_REQUIRED',
        biometryType: 'none',
      };
    },
    async hasBiometricVaultKey() {
      return { configured: false };
    },
    async clearBiometricVaultKey() {
      return { success: true };
    },
    async wrapSecretWithBiometric() {
      return {
        success: false,
        error: 'Hardware biometric unlock requires the native Android app.',
      };
    },
    async unwrapSecretWithBiometric() {
      return {
        success: false,
        error: 'Hardware biometric unlock requires the native Android app.',
      };
    },
    async checkAutofillStatus() {
      return { supported: false, enabled: false };
    },
    async openAutofillSettings() {
      return { success: false };
    },
    async bindAutofillAuthKey() {
      return { success: false };
    },
  },
});

export const aegisBiometricClient = {
  checkBiometricAvailability: async (): Promise<BiometricAvailabilityResult> => {
    return await AegisBiometric.checkBiometricAvailability();
  },
  hasBiometricVaultKey: async (): Promise<{ configured: boolean }> => {
    return await AegisBiometric.hasBiometricVaultKey();
  },
  clearBiometricVaultKey: async (): Promise<{ success: boolean }> => {
    return await AegisBiometric.clearBiometricVaultKey();
  },
  wrapSecretWithBiometric: async (options: {
    secretBase64: string;
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<BiometricPromptResult> => {
    return await AegisBiometric.wrapSecretWithBiometric(options);
  },
  unwrapSecretWithBiometric: async (options?: {
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<BiometricUnwrapResult> => {
    return await AegisBiometric.unwrapSecretWithBiometric(options);
  },
  checkAutofillStatus: async (): Promise<AutofillStatusResult> => {
    return await AegisBiometric.checkAutofillStatus();
  },
  openAutofillSettings: async (): Promise<{ success: boolean }> => {
    return await AegisBiometric.openAutofillSettings();
  },
  bindAutofillAuthKey: async (): Promise<{ success: boolean; error?: string }> => {
    return await AegisBiometric.bindAutofillAuthKey();
  },
};

export const isNativeAndroid = (): boolean => {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
};
