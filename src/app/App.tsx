import * as React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { useUiStore } from '@/state/uiStore';
import { useSessionStore } from '@/state/sessionStore';
import { appVaultService } from '@/application/services/AppVaultService';
import { networkGuard } from '@/lib/network/networkGuard';
import { webVisibility } from '@/platform/web/WebVisibilityPort';
import { logger } from '@/lib/logger';
import { registerPwaServiceWorker } from '@/platform/pwa/pwaService';
import { PwaUpdateBanner } from '@/features/pwa/PwaUpdateBanner';
import { purgeLegacyQuickPin } from '@/security/crypto/deviceAuth';
import {
  installGlobalFilePickerGuard,
  isSystemDialogActive,
} from '@/lib/platform/systemDialogGuard';
import {
  flushPendingAutoBackup,
  hasStagedAutoBackup,
  isAutoBackupEnabled,
  isTauriRuntime,
} from '@/application/services/autoBackupQueue';
import { DeveloperNoticeModal } from '@/features/updates/DeveloperNoticeModal';
import { UpdateAvailableModal } from '@/features/updates/UpdateAvailableModal';
import { getPlatformCapabilities } from '@/lib/platform/capabilities';
import {
  UPDATE_CHECK_INTERVAL_MS,
  canShowNoticeToday,
  fetchDeveloperNotice,
  fetchLatestReleaseUpdate,
  getCachedDeveloperNotice,
  isUpdateDismissed,
  isBackgroundGithubSyncEnabled,
  markNoticeSeen,
  markNoticeShownToday,
  markUpdateDismissed,
  type DeveloperNoticePayload,
  type ReleaseUpdateInfo,
} from '@/lib/updates/githubNoticeService';

export function App() {
  const theme = useUiStore((state) => state.theme);
  const themePalette = useUiStore((state) => state.themePalette);
  const customAccentHex = useUiStore((state) => state.customAccentHex);
  const highContrast = useUiStore((state) => state.highContrast);
  const setTheme = useUiStore((state) => state.setTheme);
  const setThemePalette = useUiStore((state) => state.setThemePalette);
  const status = useSessionStore((state) => state.status);
  const autoLockMinutes = useSessionStore((state) => state.autoLockMinutes);
  const lockOnVisibilityHidden = useSessionStore((state) => state.lockOnVisibilityHidden);
  const recordActivity = useSessionStore((state) => state.recordActivity);
  const caps = React.useMemo(() => getPlatformCapabilities(), []);
  const [noticeModalOpen, setNoticeModalOpen] = React.useState(false);
  const [updateModalOpen, setUpdateModalOpen] = React.useState(false);
  const [activeNotice, setActiveNotice] = React.useState<DeveloperNoticePayload>(() =>
    getCachedDeveloperNotice()
  );
  const [pendingUpdate, setPendingUpdate] = React.useState<ReleaseUpdateInfo | null>(null);

  // Initialize network guard and PWA service worker once on mount
  React.useEffect(() => {
    networkGuard.install({
      allowedDomains: ['raw.githubusercontent.com', 'api.github.com'],
    });
    purgeLegacyQuickPin();
    registerPwaServiceWorker();
    logger.info('AegisVault application initialized', { component: 'App' });

    const handlePageHide = () => {
      if (useSessionStore.getState().status === 'unlocked') {
        void appVaultService.lockVault();
      }
    };
    const uninstallFilePickerGuard = installGlobalFilePickerGuard();
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      uninstallFilePickerGuard();
      window.removeEventListener('pagehide', handlePageHide);
      networkGuard.uninstall();
    };
  }, []);

  // Sync theme, palette, custom accent, and high-contrast mode to DOM
  React.useEffect(() => {
    setTheme(theme);
    setThemePalette(themePalette);
  }, [theme, themePalette, customAccentHex, highContrast, setTheme, setThemePalette]);

  // Listen for user interaction events to record activity
  React.useEffect(() => {
    const handleActivity = () => {
      recordActivity();
    };

    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('pointerdown', handleActivity, { passive: true });

    return () => {
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('pointerdown', handleActivity);
    };
  }, [recordActivity]);

  // Android hardware Back button handler (invoked by MainActivity OnBackPressedCallback)
  React.useEffect(() => {
    const win = window as Window & { __aegisHandleBackPress?: () => 'handled' | 'exit' };
    win.__aegisHandleBackPress = () => {
      const openDialog = document.querySelector('[role="dialog"]');
      if (openDialog) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return 'handled';
      }
      const drawer = document.querySelector('aside[aria-label="Primary Navigation"]');
      if (drawer && drawer.classList.contains('translate-x-0') && window.innerWidth < 1024) {
        window.dispatchEvent(new CustomEvent('aegis-close-mobile-menu'));
        return 'handled';
      }
      const pathname = router.state.location.pathname;
      if (!['/dashboard', '/unlock', '/welcome', '/'].includes(pathname)) {
        void router.navigate('/dashboard');
        return 'handled';
      }
      return 'exit';
    };
    return () => {
      delete win.__aegisHandleBackPress;
    };
  }, []);

  // Visibility change: lock if document is hidden and user has unlocked session,
  // or lock immediately on return if inactivity timeout has already elapsed.
  React.useEffect(() => {
    const unsubscribe = webVisibility.onVisibilityChange((isVisible) => {
      const recoveryOpen = useUiStore.getState().isRecoverySetupOpen;
      if (!isVisible && status === 'unlocked' && lockOnVisibilityHidden && !isSystemDialogActive() && !recoveryOpen) {
        logger.debug('Visibility hidden: auto-locking vault for protection', { component: 'App' });
        appVaultService.lockVault();
      } else if (isVisible && status === 'unlocked' && autoLockMinutes > 0 && !isSystemDialogActive() && !recoveryOpen) {
        const lastActive = useSessionStore.getState().lastActiveTimestamp;
        if (Date.now() - lastActive >= autoLockMinutes * 60 * 1000) {
          logger.info('Inactivity timeout elapsed while backgrounded: locking vault', { component: 'App' });
          appVaultService.lockVault();
        }
      }
    });
    return unsubscribe;
  }, [status, lockOnVisibilityHidden, autoLockMinutes]);

  // Tauri Desktop window-switch lock (window.blur with 1500ms grace so OS file dialogs never falsely lock)
  React.useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    if (status !== 'unlocked' || !lockOnVisibilityHidden) return;

    let blurTimer: ReturnType<typeof setTimeout> | null = null;
    const handleBlur = () => {
      if (isSystemDialogActive()) return;
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (isSystemDialogActive()) return;
        if (useSessionStore.getState().status === 'unlocked' && useSessionStore.getState().lockOnVisibilityHidden) {
          logger.debug('Desktop window blur timeout: locking vault', { component: 'App' });
          appVaultService.lockVault();
        }
      }, 1500);
    };
    const handleFocus = () => {
      if (blurTimer) {
        clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (useSessionStore.getState().status === 'unlocked') {
        useSessionStore.getState().recordActivity(true);
      }
    };

    const handleAutoBackupVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingAutoBackup('background');
      }
    };
    const handleAutoBackupPageHide = () => {
      void flushPendingAutoBackup('background');
    };
    document.addEventListener('visibilitychange', handleAutoBackupVisibility);
    window.addEventListener('pagehide', handleAutoBackupPageHide);

    let unlistenTauriClose: (() => void) | undefined;
    if (isTauriRuntime()) {
      void import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) => {
          const win = getCurrentWindow();
          return win.onCloseRequested(async (event) => {
            if (hasStagedAutoBackup() && isAutoBackupEnabled()) {
              event.preventDefault();
              await Promise.race([
                flushPendingAutoBackup('close'),
                new Promise((resolve) => setTimeout(resolve, 2000)),
              ]);
              await win.destroy();
            }
          });
        })
        .then((fn) => {
          unlistenTauriClose = fn;
        })
        .catch(() => {
          // Ignore if Tauri window API unavailable
        });
    }

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleAutoBackupVisibility);
      window.removeEventListener('pagehide', handleAutoBackupPageHide);
      unlistenTauriClose?.();
      window.removeEventListener('focus', handleFocus);
    };
  }, [status, lockOnVisibilityHidden]);

  // Periodic inactivity checker
  React.useEffect(() => {
    if (status !== 'unlocked' || autoLockMinutes <= 0) return;

    const interval = setInterval(() => {
      const lastActive = useSessionStore.getState().lastActiveTimestamp;
      const elapsedMs = Date.now() - lastActive;
      const thresholdMs = autoLockMinutes * 60 * 1000;

      if (elapsedMs >= thresholdMs) {
        logger.info('Inactivity timeout reached: locking vault', { component: 'App' });
        appVaultService.lockVault();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [status, autoLockMinutes]);

  // 6-hour GitHub Release Update check (strict priority) & once-per-day Developer Notice sync
  const isDemoMode = useSessionStore((s) => s.isDemoMode);
  const isRecoverySetupOpen = useUiStore((s) => s.isRecoverySetupOpen);
  React.useEffect(() => {
    if (status !== 'unlocked' || isDemoMode || isRecoverySetupOpen || !isBackgroundGithubSyncEnabled()) {
      return;
    }

    let active = true;

    const runUpdateAndNoticeCheck = async () => {
      // 1. Check Update FIRST (every 6h) — Update has strict priority
      const rel = await fetchLatestReleaseUpdate(false);
      if (active && rel && !isUpdateDismissed(rel.version)) {
        setPendingUpdate(rel);
        setUpdateModalOpen(true);
        return;
      }

      // 2. Only if NO update is pending: check Developer Notice (every 6h),
      //    and show at most ONCE per calendar day.
      const notice = await fetchDeveloperNotice(false);
      if (active && notice) {
        setActiveNotice(notice);
        if (canShowNoticeToday(notice.id)) {
          markNoticeShownToday();
          setNoticeModalOpen(true);
        }
      }
    };

    void runUpdateAndNoticeCheck();
    const timer = setInterval(() => void runUpdateAndNoticeCheck(), UPDATE_CHECK_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [status, isDemoMode, isRecoverySetupOpen]);

  return (
    <>
      <RouterProvider router={router} />
      {caps.supportsPwaInstall && <PwaUpdateBanner />}
      {pendingUpdate && (
        <UpdateAvailableModal
          open={updateModalOpen}
          onOpenChange={setUpdateModalOpen}
          updateInfo={pendingUpdate}
          onDismiss={() => markUpdateDismissed(pendingUpdate.version)}
        />
      )}
      <DeveloperNoticeModal
        open={noticeModalOpen}
        onOpenChange={setNoticeModalOpen}
        notice={activeNotice}
        onAcknowledge={() => markNoticeSeen(activeNotice.id)}
      />
    </>
  );
}
