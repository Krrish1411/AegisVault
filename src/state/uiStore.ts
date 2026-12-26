import { create } from 'zustand';
import { generateSecureId } from '@/lib/security/ids';
import type { AppMode, ThemeMode } from '@/domain/vault/types';
import {
  applyCustomAccentTokens,
  clearCustomAccentTokens,
  deriveAccessibleAccentTokens,
  normalizeHex,
} from '@/lib/theme/contrastEngine';

export type ThemePalette = 'cyan' | 'proton' | 'indigo' | 'slate' | 'amber' | 'pine' | 'custom';

export interface ToastItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly variant?: 'default' | 'success' | 'warning' | 'danger';
  readonly durationMs?: number;
  readonly clipboardCountdownMs?: number;
}

interface UiState {
  theme: ThemeMode;
  themePalette: ThemePalette;
  customAccentHex: string;
  highContrast: boolean;
  appMode: AppMode;
  simpleNavMode: boolean;
  activeVaultId: string; // 'all' for aggregated view or specific vaultId
  commandPaletteOpen: boolean;
  activeNavSection: string;
  toasts: readonly ToastItem[];
  isRecoverySetupOpen: boolean;
  setRecoverySetupOpen: (open: boolean) => void;
  trashOpen: boolean;
  setTrashOpen: (open: boolean) => void;
  openItemId: string | null;
  setOpenItemId: (itemId: string | null) => void;
  vaultRevision: number;

  setTheme: (theme: ThemeMode) => void;
  setThemePalette: (palette: ThemePalette) => void;
  setCustomAccentHex: (hex: string) => void;
  setHighContrast: (enabled: boolean) => void;
  setAppMode: (mode: AppMode) => void;
  setSimpleNavMode: (simple: boolean) => void;
  setActiveVaultId: (vaultId: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setActiveNavSection: (section: string) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
  bumpVaultRevision: () => void;
  incrementVaultRevision: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('aegis_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  }
  return 'light';
};

const getInitialPalette = (): ThemePalette => {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('aegis_palette');
    if (
      saved === 'cyan' ||
      saved === 'proton' ||
      saved === 'indigo' ||
      saved === 'slate' ||
      saved === 'amber' ||
      saved === 'pine' ||
      saved === 'custom'
    ) {
      return saved;
    }
  }
  return 'cyan';
};

const getInitialCustomAccentHex = (): string => {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('aegis_custom_accent_hex');
    const normalized = saved ? normalizeHex(saved) : null;
    if (normalized) return normalized;
  }
  return '#0ea5e9';
};

const getInitialHighContrast = (): boolean => {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem('aegis_high_contrast') === 'true';
  }
  return false;
};

const getInitialSimpleNavMode = (): boolean => {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('aegis_simple_nav');
    if (saved === 'false') return false;
  }
  return true;
};

function syncDocumentAppearance(
  theme: ThemeMode,
  themePalette: ThemePalette,
  customAccentHex: string,
  highContrast: boolean
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (isDark) {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }

  root.setAttribute('data-theme', themePalette);
  if (highContrast) {
    root.setAttribute('data-high-contrast', 'true');
  } else {
    root.removeAttribute('data-high-contrast');
  }

  if (themePalette === 'custom') {
    const derived = deriveAccessibleAccentTokens(
      customAccentHex,
      isDark ? 'dark' : 'light',
      highContrast
    );
    applyCustomAccentTokens(derived);
  } else {
    clearCustomAccentTokens();
  }
}

export const useUiStore = create<UiState>((set, get) => ({
  theme: getInitialTheme(),
  themePalette: getInitialPalette(),
  customAccentHex: getInitialCustomAccentHex(),
  highContrast: getInitialHighContrast(),
  appMode: 'simple',
  simpleNavMode: getInitialSimpleNavMode(),
  activeVaultId: 'all',
  commandPaletteOpen: false,
  activeNavSection: 'dashboard',
  toasts: [],
  isRecoverySetupOpen: false,
  setRecoverySetupOpen: (isRecoverySetupOpen) => set({ isRecoverySetupOpen }),
  trashOpen: false,
  setTrashOpen: (trashOpen) => set({ trashOpen }),
  openItemId: null,
  setOpenItemId: (openItemId) => set({ openItemId }),
  vaultRevision: 0,
  bumpVaultRevision: () => set((state) => ({ vaultRevision: state.vaultRevision + 1 })),
  incrementVaultRevision: () => set((state) => ({ vaultRevision: state.vaultRevision + 1 })),

  setTheme: (theme) => {
    set({ theme });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('aegis_theme', theme);
      } catch {
        // ignore
      }
    }
    const { themePalette, customAccentHex, highContrast } = get();
    syncDocumentAppearance(theme, themePalette, customAccentHex, highContrast);
  },

  setThemePalette: (themePalette) => {
    set({ themePalette });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('aegis_palette', themePalette);
      } catch {
        // ignore
      }
    }
    const { theme, customAccentHex, highContrast } = get();
    syncDocumentAppearance(theme, themePalette, customAccentHex, highContrast);
  },

  setCustomAccentHex: (hex) => {
    const normalized = normalizeHex(hex) ?? '#0ea5e9';
    set({ customAccentHex: normalized });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('aegis_custom_accent_hex', normalized);
      } catch {
        // ignore
      }
    }
    const { theme, themePalette, highContrast } = get();
    syncDocumentAppearance(theme, themePalette, normalized, highContrast);
  },

  setHighContrast: (highContrast) => {
    set({ highContrast });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('aegis_high_contrast', String(highContrast));
      } catch {
        // ignore
      }
    }
    const { theme, themePalette, customAccentHex } = get();
    syncDocumentAppearance(theme, themePalette, customAccentHex, highContrast);
  },

  setAppMode: (appMode) => set({ appMode }),
  setSimpleNavMode: (simpleNavMode) => {
    set({ simpleNavMode });
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('aegis_simple_nav', String(simpleNavMode));
      } catch {
        // ignore
      }
    }
  },
  setActiveVaultId: (activeVaultId) => set({ activeVaultId }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setActiveNavSection: (activeNavSection) => set({ activeNavSection }),

  addToast: (toast) => {
    const id = generateSecureId('toast');
    set((state) => ({
      toasts: [...state.toasts.slice(-1), { durationMs: 3000, ...toast, id }],
    }));
    return id;
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
