import { create } from 'zustand';
import type { VaultSettings } from '@/domain/vault/types';

export type SessionStateStatus = 'uninitialized' | 'locked' | 'unlocked';

interface SessionState {
  status: SessionStateStatus;
  vaultName: string | null;
  isDemoMode: boolean;
  lastActiveTimestamp: number;
  autoLockMinutes: number; // 1, 5, 10, 15, 30, 0 (Never)
  lockOnVisibilityHidden: boolean;
  clipboardClearSeconds: number; // 10, 20, 30, 60, 0 (Never)

  setStatus: (status: SessionStateStatus) => void;
  setVaultName: (name: string | null) => void;
  setAutoLockMinutes: (minutes: number) => void;
  setLockOnVisibilityHidden: (enabled: boolean) => void;
  setClipboardClearSeconds: (seconds: number) => void;
  syncFromVaultSettings: (settings: Partial<VaultSettings>) => void;
  recordActivity: (force?: boolean) => void;
  lock: () => void;
  unlock: (vaultName?: string) => void;
  enterDemo: (vaultName?: string) => void;
  reset: () => void;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  status: 'uninitialized',
  vaultName: null,
  isDemoMode: false,
  lastActiveTimestamp: Date.now(),
  autoLockMinutes: 5,
  lockOnVisibilityHidden: false,
  clipboardClearSeconds: 30,

  setStatus: (status) => set({ status, lastActiveTimestamp: Date.now() }),
  setVaultName: (vaultName) => set({ vaultName }),
  setAutoLockMinutes: (autoLockMinutes) => set({ autoLockMinutes }),
  setLockOnVisibilityHidden: (lockOnVisibilityHidden) => set({ lockOnVisibilityHidden }),
  setClipboardClearSeconds: (clipboardClearSeconds) => set({ clipboardClearSeconds }),
  syncFromVaultSettings: (settings) =>
    set((state) => ({
      autoLockMinutes: settings.autoLockMinutes ?? state.autoLockMinutes,
      lockOnVisibilityHidden: settings.lockOnVisibilityHidden ?? state.lockOnVisibilityHidden,
      clipboardClearSeconds: settings.clearClipboardSeconds ?? state.clipboardClearSeconds,
    })),
  recordActivity: (force = false) => {
    const now = Date.now();
    if (!force && now - get().lastActiveTimestamp < 5000) return;
    set({ lastActiveTimestamp: now });
  },

  lock: () => {
    set({
      status: 'locked',
      isDemoMode: false,
      lastActiveTimestamp: Date.now(),
    });
  },

  unlock: (vaultName) => {
    set((state) => ({
      status: 'unlocked',
      isDemoMode: false,
      vaultName: vaultName ?? state.vaultName,
      lastActiveTimestamp: Date.now(),
    }));
  },

  enterDemo: (vaultName = 'Demo Vault') => {
    set({
      status: 'unlocked',
      isDemoMode: true,
      vaultName,
      lastActiveTimestamp: Date.now(),
    });
  },

  reset: () => {
    set({
      status: 'uninitialized',
      vaultName: null,
      isDemoMode: false,
      lastActiveTimestamp: Date.now(),
    });
  },
}));
