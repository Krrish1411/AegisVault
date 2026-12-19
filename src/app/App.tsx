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
import { getPlatformCapabilities } from '@/lib/platform/capabilities';
import {
  NOTICE_SYNC_INTERVAL_MS,
  UPDATE_CHECK_INTERVAL_MS,
  fetchDeveloperNotice,
  fetchLatestReleaseUpdate,
  getCachedDeveloperNotice,
  isNoticeUnseen,
  isUpdateDismissed,
  isBackgroundGithubSyncEnabled,
  markNoticeSeen,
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
  const [noticeMode, setNoticeMode] = React.useState<'notice' | 'update'>('notice');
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

  // Visibility change: lock if document is hidden and user has unlocked session,
  // or lock immediately on return if inactivity timeout has already elapsed.
  React.useEffect(() => {
    const unsubscribe = webVisibility.onVisibilityChange((isVisible) => {
      if (!isVisible && status === 'unlocked' && lockOnVisibilityHidden && !isSystemDialogActive()) {
        logger.debug('Visibility hidden: auto-locking vault for protection', { component: 'App' });
        appVaultService.lockVault();
      } else if (isVisible && status === 'unlocked' && autoLockMinutes > 0 && !isSystemDialogActive()) {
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

  // 6-hour Developer Notice sync & 1-hour GitHub Release Update check (default-on while unlocked, toggleable in Settings)
  const isDemoMode = useSessionStore((s) => s.isDemoMode);
  const isRecoverySetupOpen = useUiStore((s) => s.isRecoverySetupOpen);
  React.useEffect(() => {
    if (status !== 'unlocked' || isDemoMode || isRecoverySetupOpen || !isBackgroundGithubSyncEnabled()) {
      return;
    }

    let active = true;

    const runChecks = async () => {
      const notice = await fetchDeveloperNotice(false);
      if (active && notice) {
        setActiveNotice(notice);
        if (isNoticeUnseen(notice.id)) {
          setNoticeMode('notice');
          setNoticeModalOpen(true);
          return;
        }
      }

      const rel = await fetchLatestReleaseUpdate(false);
      if (active && rel && !isUpdateDismissed(rel.version)) {
        setPendingUpdate(rel);
        setNoticeMode('update');
        setNoticeModalOpen(true);
      }
    };

    void runChecks();
    const noticeTimer = setInterval(() => void runChecks(), NOTICE_SYNC_INTERVAL_MS);
    const updateTimer = setInterval(async () => {
      const rel = await fetchLatestReleaseUpdate(false);
      if (active && rel && !isUpdateDismissed(rel.version)) {
        setPendingUpdate(rel);
        setNoticeMode('update');
        setNoticeModalOpen(true);
      }
    }, UPDATE_CHECK_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(noticeTimer);
      clearInterval(updateTimer);
    };
  }, [status, isDemoMode, isRecoverySetupOpen]);

  return (
    <>
      <RouterProvider router={router} />
      {caps.supportsPwaInstall && <PwaUpdateBanner />}
      <DeveloperNoticeModal
        open={noticeModalOpen}
        onOpenChange={setNoticeModalOpen}
        mode={noticeMode}
        notice={activeNotice}
        updateInfo={pendingUpdate}
        onAcknowledge={() => {
          if (noticeMode === 'update' && pendingUpdate) {
            markUpdateDismissed(pendingUpdate.version);
          } else {
            markNoticeSeen(activeNotice.id);
          }
        }}
      />
    </>
  );
}
