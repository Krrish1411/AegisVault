import * as React from 'react';
import {
  getAutoBackupMaxDays,
  getLastAutoBackupMeta,
  isAutoBackupEnabled,
} from '@/application/services/autoBackupQueue';
import { useSlidingPill } from '@/ui/hooks/useSlidingPill';
import { beginSystemDialog, endSystemDialog } from '@/lib/platform/systemDialogGuard';
import { Bell, RefreshCw } from 'lucide-react';
import { AccentPickerModal } from '@/ui/navigation/AccentPickerModal';
import { getPlatformCapabilities } from '@/lib/platform/capabilities';
import {
  CURRENT_APP_VERSION,
  checkLatestReleaseUpdateWithStatus,
  fetchDeveloperNotice,
  getCachedDeveloperNotice,
  isBackgroundGithubSyncEnabled,
  type DeveloperNoticePayload,
  type ReleaseUpdateInfo,
} from '@/lib/updates/githubNoticeService';
import { DeveloperNoticeModal } from '@/features/updates/DeveloperNoticeModal';
import { UpdateAvailableModal } from '@/features/updates/UpdateAvailableModal';
import { OnboardingTourModal } from '@/features/onboarding/OnboardingTourModal';
import { ExportCsvModal } from '@/features/backup/ExportCsvModal';
import { StepUpAuthModal } from '@/features/security/StepUpAuthModal';
import { HoldToConfirmButton } from '@/ui/primitives/HoldToConfirmButton';
import { aegisBiometricClient } from '@/lib/native/biometrics';
import { networkGuard } from '@/lib/network/networkGuard';
import { WebDavSyncProvider } from '@/domain/sync/webdavSyncProvider';
import { GoogleDriveSyncProvider } from '@/domain/sync/googleDriveSyncProvider';
import { LanSyncProvider } from '@/domain/sync/lanSyncHelper';
import { getSyncMetadata, performZeroKnowledgeSync } from '@/domain/sync/syncEngine';
import type { SyncProviderId } from '@/domain/sync/syncTypes';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { Input } from '@/ui/primitives/Input';
import { Dialog } from '@/ui/primitives/Dialog';
import { ChangePasswordModal } from '@/features/recovery/ChangePasswordModal';
import { ExportBackupModal } from '@/features/backup/ExportBackupModal';
import { ImportBackupModal } from '@/features/backup/ImportBackupModal';
import { ExportShareModal } from '@/features/sharing/ExportShareModal';
import { ImportShareModal } from '@/features/sharing/ImportShareModal';
import { EmergencyKitModal } from '@/features/emergency/EmergencyKitModal';
import { EmergencyAccessModal } from '@/features/emergency/EmergencyAccessModal';
import { EmergencyUnlockModal } from '@/features/emergency/EmergencyUnlockModal';
import { ImportExternalModal } from '@/features/migration/ImportExternalModal';
import { VaultUpgradeModal } from '@/features/migration/VaultUpgradeModal';
import {
  getShortcuts,
  saveShortcut,
  resetAllShortcuts,
  type ShortcutAction,
} from '@/domain/shortcuts/shortcutEngine';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';
import { useSessionStore } from '@/state/sessionStore';
import type { ThemeMode } from '@/domain/vault/types';
import { SecuritySettingsSection } from './sections/SecuritySettingsSection';
import { BackupsSettingsSection } from './sections/BackupsSettingsSection';
import { AppearanceSettingsSection } from './sections/AppearanceSettingsSection';
import { SharingSettingsSection } from './sections/SharingSettingsSection';
import { SystemSettingsSection } from './sections/SystemSettingsSection';
import { ShortcutEditDialog } from './sections/ShortcutEditDialog';

const SHOW_SYNC_UI = false;

export function SettingsScreen() {
  const navigate = useNavigate();
  const setTrashOpen = useUiStore((state) => state.setTrashOpen);
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  const themePalette = useUiStore((state) => state.themePalette);
  const setThemePalette = useUiStore((state) => state.setThemePalette);
  const highContrast = useUiStore((state) => state.highContrast);
  const customAccentHex = useUiStore((state) => state.customAccentHex);
  const addToast = useUiStore((state) => state.addToast);

  const [autoBackupOn, setAutoBackupOn] = React.useState<boolean>(() => isAutoBackupEnabled());
  const [autoBackupDays, setAutoBackupDays] = React.useState<number>(() => getAutoBackupMaxDays());
  const [lastBackupMeta, setLastBackupMeta] = React.useState(() => getLastAutoBackupMeta());
  const [isBackingUpNow, setIsBackingUpNow] = React.useState(false);

  const autoLockMinutes = useSessionStore((state) => state.autoLockMinutes);
  const setAutoLockMinutes = useSessionStore((state) => state.setAutoLockMinutes);
  const lockOnVisibilityHidden = useSessionStore((state) => state.lockOnVisibilityHidden);
  const setLockOnVisibilityHidden = useSessionStore((state) => state.setLockOnVisibilityHidden);
  const clipboardClearSeconds = useSessionStore((state) => state.clipboardClearSeconds);
  const setClipboardClearSeconds = useSessionStore((state) => state.setClipboardClearSeconds);

  const caps = React.useMemo(() => getPlatformCapabilities(), []);
  const isDemoMode = useSessionStore((state) => state.isDemoMode);
  const sessionVaultName = useSessionStore((state) => state.vaultName);
  const [hasBiometric, setHasBiometric] = React.useState(() => appVaultService.hasBiometricUnlock());
  const [activeSettingsSection, setActiveSettingsSection] = React.useState<
    'appearance' | 'security' | 'backups' | 'sync' | 'sharing' | 'system'
  >('security');
  const {
    containerRef: sectionBarRef,
    setItemRef: setSectionBtnRef,
    pillStyle: sectionPillStyle,
  } = useSlidingPill(activeSettingsSection);

  const [showAccentPicker, setShowAccentPicker] = React.useState(false);
  const [showCsvExportModal, setShowCsvExportModal] = React.useState(false);
  const [showTourModal, setShowTourModal] = React.useState(false);
  const [showNoticeModal, setShowNoticeModal] = React.useState(false);
  const [showUpdateModal, setShowUpdateModal] = React.useState(false);
  const [activeNotice, setActiveNotice] = React.useState<DeveloperNoticePayload | null>(() => getCachedDeveloperNotice());
  const [updateInfo, setUpdateInfo] = React.useState<ReleaseUpdateInfo | null>(null);
  const [isCheckingUpdates, setIsCheckingUpdates] = React.useState(false);
  const [bgGithubSync, setBgGithubSync] = React.useState(() => isBackgroundGithubSyncEnabled());
  const [primaryVaultNameInput, setPrimaryVaultNameInput] = React.useState(sessionVaultName ?? 'Personal Vault');
  const [isRenamingPrimary, setIsRenamingPrimary] = React.useState(false);
  const [stepUpAction, setStepUpAction] = React.useState<'clear' | 'purge' | null>(null);
  const [biometricSupported, setBiometricSupported] = React.useState(false);
  const [autofillEnabled, setAutofillEnabled] = React.useState(false);
  const [autofillSupported, setAutofillSupported] = React.useState(false);
  const [autofillSyncedCount, setAutofillSyncedCount] = React.useState(0);
  const [autofillGenLength, setAutofillGenLength] = React.useState<number>(20);
  const [autofillPrivacyMask, setAutofillPrivacyMask] = React.useState<boolean>(true);
  const [isResyncingAutofill, setIsResyncingAutofill] = React.useState(false);

  const refreshAutofillStatus = React.useCallback(() => {
    aegisBiometricClient.checkAutofillStatus().then((res) => {
      setAutofillSupported(res.supported);
      setAutofillEnabled(res.enabled);
      setAutofillSyncedCount(res.syncedCount ?? 0);
    });
    aegisBiometricClient.getAutofillGeneratorLength().then((res) => {
      if (res?.length) setAutofillGenLength(res.length);
    }).catch(() => {});
    aegisBiometricClient.getAutofillPrivacyMask().then((res) => {
      if (typeof res?.enabled === 'boolean') setAutofillPrivacyMask(res.enabled);
    }).catch(() => {});
  }, []);

  React.useEffect(() => {
    appVaultService.isBiometricSupported().then(setBiometricSupported);
    refreshAutofillStatus();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        refreshAutofillStatus();
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [refreshAutofillStatus]);

  const handleToggleBiometric = async () => {
    if (hasBiometric) {
      appVaultService.clearBiometricUnlock();
      setHasBiometric(false);
      addToast({ title: 'Biometric Unlock Disabled', description: 'Biometric unlock credentials removed from this device.', variant: 'default' });
    } else {
      try {
        await appVaultService.setupBiometricUnlock();
        setHasBiometric(true);
        addToast({ title: 'Biometric Unlock Enabled', description: 'Instant hardware unlock (Fingerprint / Face ID) active.', variant: 'success' });
      } catch (e) {
        addToast({ title: 'Biometric Setup Failed', description: e instanceof Error ? e.message : 'Could not activate biometric unlock', variant: 'danger' });
      }
    }
  };

  const handleOpenAutofillSettings = async () => {
    beginSystemDialog(120_000);
    try {
      await aegisBiometricClient.openAutofillSettings();
      setTimeout(async () => {
        try {
          const res = await aegisBiometricClient.checkAutofillStatus();
          setAutofillEnabled(res.enabled);
        } finally {
          endSystemDialog();
        }
      }, 1000);
    } catch (e) {
      endSystemDialog();
      addToast({ title: 'Settings Error', description: e instanceof Error ? e.message : 'Failed to open settings', variant: 'danger' });
    }
  };

  const handleResyncAutofill = async () => {
    setIsResyncingAutofill(true);
    try {
      await appVaultService.resyncNativeAutofill();
      const status = await aegisBiometricClient.checkAutofillStatus();
      setAutofillSyncedCount(status.syncedCount ?? 0);
      addToast({ title: 'Autofill Index Re-synced', description: `${status.syncedCount ?? 0} logins indexed for Android Autofill.`, variant: 'success' });
    } finally {
      setIsResyncingAutofill(false);
    }
  };

  const handleBackupNow = async () => {
    setIsBackingUpNow(true);
    try {
      const res = await appVaultService.triggerAutoBackupNow();
      setLastBackupMeta(getLastAutoBackupMeta());
      if (res.ok) {
        addToast({ title: 'Auto-Backup Saved', description: `Saved ${res.filename ?? 'encrypted backup'}.`, variant: 'success' });
      } else {
        addToast({ title: 'Backup Skipped / Failed', description: res.error ?? 'Could not save rolling backup.', variant: 'warning' });
      }
    } finally {
      setIsBackingUpNow(false);
    }
  };

  const handleRenamePrimaryVault = async () => {
    setIsRenamingPrimary(true);
    try {
      await appVaultService.renamePrimaryVault(primaryVaultNameInput.trim());
      addToast({ title: 'Vault Renamed', description: `Primary vault renamed to "${primaryVaultNameInput.trim()}".`, variant: 'success' });
    } catch (err) {
      addToast({ title: 'Rename Failed', description: err instanceof Error ? err.message : 'Could not rename vault.', variant: 'danger' });
    } finally {
      setIsRenamingPrimary(false);
    }
  };

  // Modals state
  const [showChangePasswordModal, setShowChangePasswordModal] = React.useState(false);
  const [showExportModal, setShowExportModal] = React.useState(false);
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [showExportShareModal, setShowExportShareModal] = React.useState(false);
  const [showImportShareModal, setShowImportShareModal] = React.useState(false);
  const [showEmergencyKitModal, setShowEmergencyKitModal] = React.useState(false);
  const [showEmergencyAccessModal, setShowEmergencyAccessModal] = React.useState(false);
  const [showEmergencyUnlockModal, setShowEmergencyUnlockModal] = React.useState(false);
  const [showExternalImportModal, setShowExternalImportModal] = React.useState(false);
  const [showVaultUpgradeModal, setShowVaultUpgradeModal] = React.useState(false);

  // Zero-Knowledge BYO Sync state
  const [syncProviderId, setSyncProviderId] = React.useState<SyncProviderId>('webdav');
  const [syncWebDavUrl, setSyncWebDavUrl] = React.useState('');
  const [syncWebDavUser, setSyncWebDavUser] = React.useState('');
  const [syncWebDavPass, setSyncWebDavPass] = React.useState('');
  const [syncDriveToken, setSyncDriveToken] = React.useState('');
  const [syncPassphrase, setSyncPassphrase] = React.useState('');
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [syncMeta, setSyncMeta] = React.useState(() => getSyncMetadata());

  // Dynamic Keyboard Shortcuts state
  const [shortcuts, setShortcuts] = React.useState<ShortcutAction[]>(() => getShortcuts());
  const [editingShortcut, setEditingShortcut] = React.useState<ShortcutAction | null>(null);
  const [newKeyString, setNewKeyString] = React.useState('');

  React.useEffect(() => {
    const handleUpdated = () => setShortcuts(getShortcuts());
    window.addEventListener('aegis-shortcuts-updated', handleUpdated);
    return () => window.removeEventListener('aegis-shortcuts-updated', handleUpdated);
  }, []);

  const handleSyncNow = async () => {
    if (!syncPassphrase || syncPassphrase.trim().length < 12) {
      addToast({ title: 'Sync Passphrase Required', description: 'Enter an encryption passphrase (min 12 chars) for your encrypted sync blob.', variant: 'warning' });
      return;
    }
    setIsSyncing(true);
    try {
      let provider;
      if (syncProviderId === 'webdav') {
        const parsed = new URL(syncWebDavUrl);
        networkGuard.setSyncAllowedDomains([parsed.hostname]);
        provider = new WebDavSyncProvider({
          fileUrl: syncWebDavUrl,
          ...(syncWebDavUser ? { username: syncWebDavUser } : {}),
          ...(syncWebDavPass ? { password: syncWebDavPass } : {}),
        });
      } else if (syncProviderId === 'gdrive_appdata') {
        networkGuard.setSyncAllowedDomains(['www.googleapis.com']);
        provider = new GoogleDriveSyncProvider({ accessToken: syncDriveToken });
      } else {
        provider = new LanSyncProvider();
      }
      const result = await performZeroKnowledgeSync(provider, syncPassphrase, appVaultService);
      setSyncMeta(getSyncMetadata());
      addToast({
        title: 'Zero-Knowledge Sync Complete',
        description: result.pulledAndMerged ? 'Remote encrypted changes merged locally and pushed.' : 'Encrypted vault blob pushed successfully.',
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Sync Failed', description: err instanceof Error ? err.message : 'Unable to complete BYO sync', variant: 'danger' });
    } finally {
      networkGuard.clearSyncAllowedDomains();
      setIsSyncing(false);
    }
  };

  const handleStartEdit = (sc: ShortcutAction) => {
    setEditingShortcut(sc);
    setNewKeyString(sc.currentKey);
  };

  const handleSaveEdit = () => {
    if (!editingShortcut || !newKeyString.trim()) return;
    setShortcuts(saveShortcut(editingShortcut.id, newKeyString));
    setEditingShortcut(null);
    addToast({ title: 'Shortcut Saved', description: `Updated shortcut for "${editingShortcut.title}" to ${newKeyString.trim()}`, variant: 'success' });
  };

  const handleResetShortcuts = () => {
    if (confirm('Reset all keyboard shortcuts to factory defaults?')) {
      setShortcuts(resetAllShortcuts());
      setEditingShortcut(null);
      addToast({ title: 'Shortcuts Reset', description: 'All shortcuts restored to defaults.', variant: 'default' });
    }
  };

  // Danger Zone Modals state
  const [showClearDataModal, setShowClearDataModal] = React.useState(false);
  const [showPurgeVaultModal, setShowPurgeVaultModal] = React.useState(false);
  const [isClearing, setIsClearing] = React.useState(false);
  const [isPurging, setIsPurging] = React.useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = React.useState('');

  const handleThemeChange = (newTheme: ThemeMode) => {
    setTheme(newTheme);
    addToast({ title: 'Theme updated', description: `Theme set to ${newTheme} mode.`, variant: 'default' });
  };

  const handleOpenDeveloperNotice = async () => {
    const notice = await fetchDeveloperNotice(true);
    if (notice) {
      setActiveNotice(notice);
      setShowNoticeModal(true);
    } else if (activeNotice) {
      setShowNoticeModal(true);
    } else {
      addToast({ title: 'No Developer Notice', description: 'Could not fetch developer notice right now (offline or empty).', variant: 'default' });
    }
  };

  const handleCheckUpdates = async () => {
    setIsCheckingUpdates(true);
    try {
      const outcome = await checkLatestReleaseUpdateWithStatus(true);
      if (outcome.status === 'update_available') {
        setUpdateInfo(outcome.update);
        setShowUpdateModal(true);
      } else if (outcome.status === 'up_to_date') {
        addToast({ title: 'Up to Date', description: `You are running the latest version (v${CURRENT_APP_VERSION}).`, variant: 'success' });
      } else {
        addToast({ title: 'Update Check Failed', description: outcome.reason, variant: 'danger' });
      }
    } finally {
      setIsCheckingUpdates(false);
    }
  };

  return (
    <>
      <div className="space-y-8 animate-fade-in w-full">
        {/* Header */}
        <div className="border-b border-border pb-6 space-y-4">
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-ink">Settings &amp; Security</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Organized controls for Obsidian appearance, session hardening, encrypted backups, sync, and vault data.
            </p>
          </div>

          {/* Compact Top-Level Version / Update / Notice Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-ink">AegisVault</span>
              <Badge variant="default" className="text-[10px] font-mono tabular-nums">
                v{CURRENT_APP_VERSION}
              </Badge>
              {updateInfo && (
                <Badge variant="success" className="text-[10px]">
                  Update available
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" isLoading={isCheckingUpdates} onClick={handleCheckUpdates} className="text-xs gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-accent" />
                <span>Check Updates</span>
              </Button>
              <Button size="sm" variant="outline" onClick={handleOpenDeveloperNotice} className="text-xs gap-1.5">
                <Bell className="h-3.5 w-3.5 text-accent" />
                <span>Developer Notice</span>
              </Button>
            </div>
          </div>

          {/* Section Switcher Bar */}
          <div
            ref={sectionBarRef}
            className="relative flex items-center gap-1 overflow-x-auto max-w-full rounded-2xl border border-border bg-surface p-1 no-scrollbar"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-accent shadow-xs transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{ width: sectionPillStyle.width, transform: `translate3d(${sectionPillStyle.x}px, 0, 0)`, opacity: sectionPillStyle.ready ? 1 : 0 }}
            />
            {[
              { id: 'security', label: 'Security' },
              { id: 'appearance', label: 'Appearance' },
              { id: 'backups', label: 'Backups' },
              ...(SHOW_SYNC_UI ? [{ id: 'sync', label: 'Sync' }] : []),
              { id: 'sharing', label: 'Sharing' },
              { id: 'system', label: 'System' },
            ].map((sec) => (
              <button
                key={sec.id}
                ref={setSectionBtnRef(sec.id as typeof activeSettingsSection)}
                type="button"
                onClick={() => setActiveSettingsSection(sec.id as typeof activeSettingsSection)}
                className={`relative z-10 shrink-0 whitespace-nowrap min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer ${
                  activeSettingsSection === sec.id ? 'text-accent-foreground' : 'text-text-secondary hover:text-ink'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {activeSettingsSection === 'security' && (
            <SecuritySettingsSection
              isAndroidNative={caps.isAndroidNative}
              hasBiometric={hasBiometric}
              biometricSupported={biometricSupported}
              autofillEnabled={autofillEnabled}
              autofillSupported={autofillSupported}
              autofillSyncedCount={autofillSyncedCount}
              autofillGenLength={autofillGenLength}
              autofillPrivacyMask={autofillPrivacyMask}
              isResyncingAutofill={isResyncingAutofill}
              autoLockMinutes={autoLockMinutes}
              lockOnVisibilityHidden={lockOnVisibilityHidden}
              clipboardClearSeconds={clipboardClearSeconds}
              onOpenVaultUpgrade={() => setShowVaultUpgradeModal(true)}
              onOpenChangePassword={() => setShowChangePasswordModal(true)}
              onToggleBiometric={handleToggleBiometric}
              onOpenAutofillSettings={handleOpenAutofillSettings}
              onSetAutofillGenLength={setAutofillGenLength}
              onSetAutofillPrivacyMask={setAutofillPrivacyMask}
              onResyncAutofill={handleResyncAutofill}
              onSetAutoLockMinutes={setAutoLockMinutes}
              onSetClipboardClearSeconds={setClipboardClearSeconds}
              onSetLockOnVisibilityHidden={setLockOnVisibilityHidden}
              addToast={addToast}
            />
          )}

          {activeSettingsSection === 'backups' && (
            <BackupsSettingsSection
              isTauriDesktop={caps.isTauriDesktop}
              isAndroidNative={caps.isAndroidNative}
              isWebBrowser={caps.isWebBrowser}
              autoBackupOn={autoBackupOn}
              autoBackupDays={autoBackupDays}
              lastBackupMeta={lastBackupMeta}
              isBackingUpNow={isBackingUpNow}
              onOpenExport={() => setShowExportModal(true)}
              onOpenImport={() => setShowImportModal(true)}
              onOpenExternalImport={() => setShowExternalImportModal(true)}
              onOpenCsvExport={() => setShowCsvExportModal(true)}
              onSetAutoBackupOn={setAutoBackupOn}
              onSetAutoBackupDays={setAutoBackupDays}
              onBackupNow={handleBackupNow}
              addToast={addToast}
            />
          )}

          {activeSettingsSection === 'appearance' && (
            <AppearanceSettingsSection
              theme={theme}
              themePalette={themePalette}
              highContrast={highContrast}
              customAccentHex={customAccentHex}
              onThemeChange={handleThemeChange}
              onSetPalette={setThemePalette}
              onOpenAccentPicker={() => setShowAccentPicker(true)}
              addToast={addToast}
            />
          )}

          {(activeSettingsSection === 'sharing' || (SHOW_SYNC_UI && activeSettingsSection === 'sync')) && (
            <SharingSettingsSection
              mode={activeSettingsSection === 'sync' ? 'sync' : 'sharing'}
              onOpenExportShare={() => setShowExportShareModal(true)}
              onOpenImportShare={() => setShowImportShareModal(true)}
              onOpenEmergencyAccess={() => setShowEmergencyAccessModal(true)}
              onOpenEmergencyUnlock={() => setShowEmergencyUnlockModal(true)}
              onOpenEmergencyKit={() => setShowEmergencyKitModal(true)}
              syncProviderId={syncProviderId}
              syncWebDavUrl={syncWebDavUrl}
              syncWebDavUser={syncWebDavUser}
              syncWebDavPass={syncWebDavPass}
              syncDriveToken={syncDriveToken}
              syncPassphrase={syncPassphrase}
              isSyncing={isSyncing}
              syncMeta={syncMeta}
              onSetSyncProviderId={setSyncProviderId}
              onSetSyncWebDavUrl={setSyncWebDavUrl}
              onSetSyncWebDavUser={setSyncWebDavUser}
              onSetSyncWebDavPass={setSyncWebDavPass}
              onSetSyncDriveToken={setSyncDriveToken}
              onSetSyncPassphrase={setSyncPassphrase}
              onSyncNow={handleSyncNow}
            />
          )}

          {activeSettingsSection === 'system' && (
            <SystemSettingsSection
              supportsKeyboardShortcuts={caps.supportsKeyboardShortcuts}
              isTauriDesktop={caps.isTauriDesktop}
              isAndroidNative={caps.isAndroidNative}
              shortcuts={shortcuts}
              primaryVaultNameInput={primaryVaultNameInput}
              isRenamingPrimary={isRenamingPrimary}
              bgGithubSync={bgGithubSync}
              isCheckingUpdates={isCheckingUpdates}
              onResetShortcuts={handleResetShortcuts}
              onStartEditShortcut={handleStartEdit}
              onPrimaryVaultNameChange={setPrimaryVaultNameInput}
              onRenamePrimaryVault={handleRenamePrimaryVault}
              onOpenTour={() => setShowTourModal(true)}
              onSetBgGithubSync={setBgGithubSync}
              onOpenDeveloperNotice={handleOpenDeveloperNotice}
              onCheckUpdates={handleCheckUpdates}
              onOpenTrash={() => setTrashOpen(true)}
              onOpenClearData={() => setShowClearDataModal(true)}
              onOpenPurgeVault={() => {
                setPurgeConfirmText('');
                setShowPurgeVaultModal(true);
              }}
              onNavigateWelcome={() => navigate('/welcome')}
            />
          )}
        </div>
      </div>

      {/* Modals */}
      <AccentPickerModal open={showAccentPicker} onOpenChange={setShowAccentPicker} />

      <Dialog
        open={showClearDataModal}
        onOpenChange={setShowClearDataModal}
        title="Clear All Vault Data"
        description="Are you sure you want to delete all stored credentials, cards, and secure notes? Your master password and vault containers will be kept intact."
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 rounded-lg border border-danger/40 bg-danger/10 text-xs text-danger font-medium leading-relaxed">
            Irreversible Action (No Undo): All items and attachments will be permanently deleted from local encrypted storage. Master Password verification is required.
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowClearDataModal(false)} disabled={isClearing}>
              Cancel
            </Button>
            <HoldToConfirmButton
              label="Hold to Clear All Data"
              disabled={isClearing}
              onConfirm={() => {
                setShowClearDataModal(false);
                setStepUpAction('clear');
              }}
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        open={showPurgeVaultModal}
        onOpenChange={setShowPurgeVaultModal}
        title="Permanently Delete Entire Vault"
        description="This will irreversibly destroy your entire encrypted vault, all keys, and settings. Type 'DELETE' and verify your Master Password to confirm."
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 rounded-lg border border-danger/40 bg-danger/10 text-xs text-danger font-medium leading-relaxed">
            Irreversible Action (No Undo): You will be locked out and returned to the Welcome screen. All encrypted data will be permanently wiped.
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-primary">Type DELETE to confirm</label>
            <Input placeholder="DELETE" value={purgeConfirmText} onChange={(e) => setPurgeConfirmText(e.target.value)} className="font-mono" />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowPurgeVaultModal(false)} disabled={isPurging}>
              Cancel
            </Button>
            <HoldToConfirmButton
              label="Hold to Destroy Vault"
              disabled={purgeConfirmText !== 'DELETE' || isPurging}
              onConfirm={() => {
                setShowPurgeVaultModal(false);
                setStepUpAction('purge');
              }}
            />
          </div>
        </div>
      </Dialog>

      <ChangePasswordModal open={showChangePasswordModal} onOpenChange={setShowChangePasswordModal} />
      <ExportBackupModal open={showExportModal} onOpenChange={setShowExportModal} />
      <ImportBackupModal open={showImportModal} onOpenChange={setShowImportModal} onImported={() => {}} />
      <ExportShareModal open={showExportShareModal} onOpenChange={setShowExportShareModal} />
      <ImportShareModal open={showImportShareModal} onOpenChange={setShowImportShareModal} />
      <EmergencyKitModal open={showEmergencyKitModal} onOpenChange={setShowEmergencyKitModal} />
      <EmergencyAccessModal open={showEmergencyAccessModal} onOpenChange={setShowEmergencyAccessModal} />
      <EmergencyUnlockModal open={showEmergencyUnlockModal} onOpenChange={setShowEmergencyUnlockModal} />
      <ImportExternalModal open={showExternalImportModal} onOpenChange={setShowExternalImportModal} />
      <VaultUpgradeModal open={showVaultUpgradeModal} onOpenChange={setShowVaultUpgradeModal} />

      <ShortcutEditDialog
        editingShortcut={editingShortcut}
        newKeyString={newKeyString}
        onClose={() => setEditingShortcut(null)}
        onChangeKey={setNewKeyString}
        onSave={handleSaveEdit}
      />

      <ExportCsvModal open={showCsvExportModal} onOpenChange={setShowCsvExportModal} />
      <OnboardingTourModal open={showTourModal} onOpenChange={setShowTourModal} isDemoMode={isDemoMode} />
      {activeNotice && (
        <DeveloperNoticeModal open={showNoticeModal} onOpenChange={setShowNoticeModal} notice={activeNotice} onAcknowledge={() => {}} />
      )}
      {updateInfo && (
        <UpdateAvailableModal open={showUpdateModal} onOpenChange={setShowUpdateModal} updateInfo={updateInfo} onDismiss={() => {}} />
      )}

      <StepUpAuthModal
        open={stepUpAction !== null}
        onOpenChange={(open) => {
          if (!open) setStepUpAction(null);
        }}
        actionLabel={stepUpAction === 'purge' ? 'permanently destroy entire vault' : 'clear all vault records'}
        onVerified={async () => {
          if (stepUpAction === 'clear') {
            setIsClearing(true);
            try {
              const res = await appVaultService.clearAllItems();
              addToast({ title: 'Vault Data Cleared', description: `Successfully deleted ${res.deletedCount} items.`, variant: 'default' });
            } finally {
              setIsClearing(false);
            }
          } else if (stepUpAction === 'purge') {
            setIsPurging(true);
            try {
              await appVaultService.purgeEntireVault();
              addToast({ title: 'Vault Purged', description: 'All local encrypted data has been permanently removed.', variant: 'default' });
              navigate('/');
            } finally {
              setIsPurging(false);
            }
          }
          setStepUpAction(null);
        }}
      />
    </>
  );
}
