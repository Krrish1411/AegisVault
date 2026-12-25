import * as React from 'react';
import {
  getAutoBackupMaxDays,
  getLastAutoBackupMeta,
  isAutoBackupEnabled,
  setAutoBackupEnabled,
  setAutoBackupMaxDays,
} from '@/application/services/autoBackupQueue';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import { useSlidingPill } from '@/ui/hooks/useSlidingPill';
import { beginSystemDialog, endSystemDialog } from '@/lib/platform/systemDialogGuard';
import {
  Shield,
  Moon,
  Sun,
  Laptop,
  Clock,
  HardDrive,
  Cpu,
  WifiOff,
  Clipboard,
  EyeOff,
  KeyRound,
  Download,
  Upload,
  FileArchive,
  Share2,
  Printer,
  AlertTriangle,
  FileText,
  Sparkles,
  Trash2,
  Users,
  Key,
  Keyboard,
  RotateCcw,
  Edit3,
  Compass,
  ArrowRight,
  Fingerprint,
  ExternalLink,
  Palette,
  Contrast,
  FileSpreadsheet,
  MessageSquarePlus,
  Bell,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { AccentPickerModal } from '@/ui/navigation/AccentPickerModal';
import { getPlatformCapabilities } from '@/lib/platform/capabilities';
import {
  CURRENT_APP_VERSION,
  checkLatestReleaseUpdateWithStatus,
  fetchDeveloperNotice,
  getCachedDeveloperNotice,
  isBackgroundGithubSyncEnabled,
  setBackgroundGithubSyncEnabled,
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
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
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
import { BuyMeACoffeeButton } from '@/ui/primitives/BuyMeACoffeeButton';
import {
  getShortcuts,
  saveShortcut,
  resetAllShortcuts,
  formatShortcut,
  type ShortcutAction,
} from '@/domain/shortcuts/shortcutEngine';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore, type ThemePalette } from '@/state/uiStore';
import { useSessionStore } from '@/state/sessionStore';
import type { ThemeMode } from '@/domain/vault/types';

const SHOW_SYNC_UI = false;

export function SettingsScreen() {
  const navigate = useNavigate();
  const setTrashOpen = useUiStore((state) => state.setTrashOpen);
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  const themePalette = useUiStore((state) => state.themePalette);
  const setThemePalette = useUiStore((state) => state.setThemePalette);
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

  // Biometric & Autofill state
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
  const highContrast = useUiStore((state) => state.highContrast);
  const customAccentHex = useUiStore((state) => state.customAccentHex);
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
      addToast({
        title: 'Biometric Unlock Disabled',
        description: 'Biometric unlock credentials removed from this device.',
        variant: 'default',
      });
    } else {
      try {
        await appVaultService.setupBiometricUnlock();
        setHasBiometric(true);
        addToast({
          title: 'Biometric Unlock Enabled',
          description: 'Instant hardware unlock (Fingerprint / Face ID) active.',
          variant: 'success',
        });
      } catch (e) {
        addToast({
          title: 'Biometric Setup Failed',
          description: e instanceof Error ? e.message : 'Could not activate biometric unlock',
          variant: 'danger',
        });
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
      addToast({
        title: 'Settings Error',
        description: e instanceof Error ? e.message : 'Failed to open settings',
        variant: 'danger',
      });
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
    const handleUpdated = () => {
      setShortcuts(getShortcuts());
    };
    window.addEventListener('aegis-shortcuts-updated', handleUpdated);
    return () => window.removeEventListener('aegis-shortcuts-updated', handleUpdated);
  }, []);

  const handleSyncNow = async () => {
    if (!syncPassphrase || syncPassphrase.trim().length < 12) {
      addToast({
        title: 'Sync Passphrase Required',
        description: 'Enter an encryption passphrase (min 12 chars) for your encrypted sync blob.',
        variant: 'warning',
      });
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
        description: result.pulledAndMerged
          ? 'Remote encrypted changes merged locally and pushed.'
          : 'Encrypted vault blob pushed successfully.',
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Sync Failed',
        description: err instanceof Error ? err.message : 'Unable to complete BYO sync',
        variant: 'danger',
      });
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
    const updated = saveShortcut(editingShortcut.id, newKeyString);
    setShortcuts(updated);
    setEditingShortcut(null);
    addToast({
      title: 'Shortcut Saved',
      description: `Updated shortcut for "${editingShortcut.title}" to ${newKeyString.trim()}`,
      variant: 'success',
    });
  };

  const handleResetShortcuts = () => {
    if (confirm('Reset all keyboard shortcuts to factory defaults?')) {
      const reset = resetAllShortcuts();
      setShortcuts(reset);
      setEditingShortcut(null);
      addToast({
        title: 'Shortcuts Reset',
        description: 'All shortcuts restored to defaults.',
        variant: 'default',
      });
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
    addToast({
      title: 'Theme updated',
      description: `Theme set to ${newTheme} mode.`,
      variant: 'default',
    });
  };

  const handleOpenDeveloperNotice = async () => {
    const notice = await fetchDeveloperNotice(true);
    if (notice) {
      setActiveNotice(notice);
      setShowNoticeModal(true);
    } else if (activeNotice) {
      setShowNoticeModal(true);
    } else {
      addToast({
        title: 'No Developer Notice',
        description: 'Could not fetch developer notice right now (offline or empty).',
        variant: 'default',
      });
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
        addToast({
          title: 'Up to Date',
          description: `You are running the latest version (v${CURRENT_APP_VERSION}).`,
          variant: 'success',
        });
      } else {
        addToast({
          title: 'Update Check Failed',
          description: outcome.reason,
          variant: 'danger',
        });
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
              <Button
                size="sm"
                variant="outline"
                isLoading={isCheckingUpdates}
                onClick={handleCheckUpdates}
                className="text-xs gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5 text-accent" />
                <span>Check Updates</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenDeveloperNotice}
                className="text-xs gap-1.5"
              >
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
              style={{
                width: sectionPillStyle.width,
                transform: `translate3d(${sectionPillStyle.x}px, 0, 0)`,
                opacity: sectionPillStyle.ready ? 1 : 0,
              }}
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
                  activeSettingsSection === sec.id
                    ? 'text-accent-foreground'
                    : 'text-text-secondary hover:text-ink'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {/* SECTION: SECURITY & KEY MANAGEMENT */}
          {activeSettingsSection === 'security' && (
          <>
          {/* Master Password & Recovery Card */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Master Password & Key Management</CardTitle>
              <CardDescription className="text-xs">
                Change your master password, check your recovery words, or make the vault harder to guess.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex items-center gap-3 min-w-0">
                  <KeyRound className="h-5 w-5 text-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-primary">Master Passphrase</p>
                    <p className="text-xs text-text-secondary">Opens this vault on this device</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowVaultUpgradeModal(true)}
                    className="text-xs gap-1.5 text-accent"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    <span>Strengthen encryption</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowChangePasswordModal(true)}
                    className="text-xs"
                  >
                    Change Password
                  </Button>
                </div>
              </div>

              {/* Pure Biometric Unlock (Fingerprint / Face ID) */}
              {caps.isAndroidNative && (
              <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex items-center gap-3">
                  <Fingerprint className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-xs font-semibold text-text-primary">Pure Biometric Unlock (Fingerprint / Face ID)</p>
                      <Badge variant={hasBiometric ? 'success' : 'secondary'} className="text-[10px] px-1.5 py-0.5">
                        {hasBiometric ? 'Active' : 'Disabled'}
                      </Badge>
                      <span className="text-[10px] text-accent font-medium">
                        {biometricSupported ? '• Hardware Ready' : '• Android Keystore Required'}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {hasBiometric
                        ? 'Hardware-grade biometric unlock active (BIOMETRIC_STRONG). Zero PINs needed.'
                        : biometricSupported
                          ? 'Unlock vault with fingerprint or 3D face recognition instead of typing full master password'
                          : 'Hardware biometric unlock is available on the native Android app with enrolled biometrics'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={hasBiometric ? 'outline' : 'default'}
                    onClick={handleToggleBiometric}
                    disabled={!hasBiometric && !biometricSupported}
                    className="text-xs shrink-0"
                  >
                    {hasBiometric
                      ? 'Disable Biometrics'
                      : biometricSupported
                        ? 'Enable Biometrics'
                        : 'Android App Required'}
                  </Button>
                </div>
              </div>

              {/* Android System-Wide Autofill Service */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-xs font-semibold text-text-primary">System-Wide Android Autofill</p>
                      <Badge variant={autofillEnabled ? 'success' : 'secondary'} className="text-[10px] px-1.5 py-0.5">
                        {autofillEnabled ? 'Active' : 'Not Configured'}
                      </Badge>
                      <span className="text-[10px] text-accent font-medium">
                        {autofillSupported ? '• Engine Ready' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {autofillEnabled
                        ? 'AegisVault is your primary system autofill provider. Credentials fill in <5ms across apps and browsers.'
                        : 'Autofill logins across Chromium-based browsers, Firefox, and native Android apps directly from local SQLite database'}
                    </p>
                    <p className="text-[11px] font-mono text-text-secondary tabular-nums">
                      {autofillSyncedCount} logins indexed for Android Autofill
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                      <span className="text-[11px] text-text-secondary mr-1">
                        Autofill Password Generator Length:
                      </span>
                      {([12, 16, 20, 24, 32] as const).map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={async () => {
                            setAutofillGenLength(len);
                            await aegisBiometricClient.setAutofillGeneratorLength({ length: len });
                            addToast({
                              title: 'Generator Length Updated',
                              description: `Autofill generator set to ${len} characters.`,
                              variant: 'success',
                            });
                          }}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-semibold cursor-pointer border transition-colors ${
                            autofillGenLength === len
                              ? 'border-accent bg-accent text-accent-foreground'
                              : 'border-border bg-surface text-text-secondary hover:border-accent/50'
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-text-secondary bg-surface/70 border border-border rounded-md px-2.5 py-2 leading-relaxed mt-1.5">
                      <span className="font-semibold text-text-primary">Brave / Chromium Tip:</span> In your browser Settings → Autofill services, choose <span className="font-medium text-text-primary">Autofill using another service</span> for reliable 2-step logins. You can also add the <span className="font-medium text-text-primary">AegisVault</span> Quick Settings tile from Android&apos;s pull-down shade.
                    </p>
                    <div className="pt-2 space-y-1.5">
                      <p className="text-[11px] text-text-secondary leading-relaxed">
                        <span className="font-semibold text-text-primary">Quick Settings Tile:</span> Pull down Android&apos;s Quick Settings shade on any login screen and tap <span className="font-medium text-text-primary">AegisVault</span> to unlock and copy a password in 1 tap (useful when a browser hides the keyboard autofill bar).
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs gap-1.5"
                        onClick={async () => {
                          const res = await aegisBiometricClient.requestAddQuickTile();
                          if (res.status === 'added') {
                            addToast({
                              title: 'Quick Tile Added',
                              description: 'AegisVault is now in your Android Quick Settings shade.',
                              variant: 'success',
                            });
                          } else if (res.status === 'already_added') {
                            addToast({
                              title: 'Already Added',
                              description: 'The AegisVault tile is already in your Quick Settings shade.',
                              variant: 'default',
                            });
                          } else if (res.status === 'manual_required') {
                            addToast({
                              title: 'Add Manually (Android 12 or older)',
                              description: 'Pull down Quick Settings → tap Edit (pencil icon) → drag AegisVault into your active tiles.',
                              variant: 'default',
                            });
                          }
                        }}
                      >
                        Add AegisVault Quick Tile
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-border/50">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-text-primary">
                          Hide Account &amp; Email Until Unlocked
                        </p>
                        <p className="text-[11px] text-text-secondary">
                          Shows only &ldquo;Unlock AegisVault&rdquo; on your keyboard until Fingerprint/Face verification succeeds.
                        </p>
                      </div>
                      <SquashSwitch
                        size="sm"
                        checked={autofillPrivacyMask}
                        label="Hide Account and Email Until Unlocked"
                        onChange={async (next) => {
                          setAutofillPrivacyMask(next);
                          await aegisBiometricClient.setAutofillPrivacyMask({ enabled: next });
                          addToast({
                            title: next ? 'Privacy Mode Enabled' : 'Privacy Mode Disabled',
                            description: next
                              ? 'Keyboard chips will only show "Unlock AegisVault" until verified.'
                              : 'Account titles may appear on keyboard chips before verification.',
                            variant: 'success',
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={isResyncingAutofill}
                    onClick={async () => {
                      setIsResyncingAutofill(true);
                      try {
                        await appVaultService.resyncNativeAutofill();
                        const status = await aegisBiometricClient.checkAutofillStatus();
                        setAutofillSyncedCount(status.syncedCount ?? 0);
                        addToast({
                          title: 'Autofill Index Re-synced',
                          description: `${status.syncedCount ?? 0} logins indexed for Android Autofill.`,
                          variant: 'success',
                        });
                      } finally {
                        setIsResyncingAutofill(false);
                      }
                    }}
                    className="text-xs shrink-0"
                  >
                    <span>Re-sync Now</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleOpenAutofillSettings}
                    className="text-xs shrink-0 gap-1.5"
                  >
                    <span>Configure Autofill</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              </>
              )}
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: RECOVERY & BACKUPS */}
          {activeSettingsSection === 'backups' && (
          <>
          {/* Encrypted Backup & Portability */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Encrypted Portability & Backups</CardTitle>
              <CardDescription className="text-xs">
                Export or restore full encrypted snapshots (.aegisvault), or import accounts from other password managers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Export Card */}
                <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Download className="h-4 w-4 text-accent" />
                      <span className="text-xs font-semibold text-text-primary">Export Encrypted Backup</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Downloads an encrypted `.aegisvault` container containing your complete vault payload.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowExportModal(true)}
                    className="w-full text-xs gap-1.5"
                  >
                    <FileArchive className="h-3.5 w-3.5" />
                    <span>Create Backup</span>
                  </Button>
                </div>

                {/* Import Backup Card */}
                <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Upload className="h-4 w-4 text-accent" />
                      <span className="text-xs font-semibold text-text-primary">Restore from Backup</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Restore or merge items from a previous encrypted `.aegisvault` file.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowImportModal(true)}
                    className="w-full text-xs gap-1.5"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Backup</span>
                  </Button>
                </div>

                {/* Third-Party Migration / CSV Card */}
                <div className="p-4 rounded-lg border border-accent/40 bg-accent/5 space-y-3 flex flex-col justify-between shadow-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Upload className="h-4 w-4 text-accent" />
                      <span className="text-xs font-bold text-text-primary">Import CSV & Password Managers</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Import from CSV, Bitwarden, 1Password, Proton Pass, Chromium-based browsers, LastPass, or KeePass.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => setShowExternalImportModal(true)}
                    className="w-full text-xs gap-1.5 font-semibold"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Passwords / CSV</span>
                  </Button>
                </div>

                {/* Unencrypted CSV Export Card */}
                <div className="p-4 rounded-lg border border-warning/35 bg-warning/5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-warning" />
                      <span className="text-xs font-semibold text-text-primary">Export Unencrypted CSV</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Spreadsheet-ready UTF-8 CSV (requires Master Password confirmation &amp; security warning).
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCsvExportModal(true)}
                    className="w-full text-xs gap-1.5 border-warning/40 text-warning hover:bg-warning/10"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export CSV…</span>
                  </Button>
                </div>
              </div>

              {/* Auto Encrypted Rolling Backup on Lock */}
              <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-text-primary">
                      Auto Encrypted Backup on Lock / Close
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Saves an encrypted <code>.aegisvault</code> snapshot (opens with your exact Master Password &amp; 24-word Recovery Phrase) whenever you lock.
                    </p>
                  </div>
                  {(caps.isTauriDesktop || caps.isAndroidNative) && (
                    <SquashSwitch
                      checked={autoBackupOn}
                      label="Enable 7-day rolling encrypted auto-backup"
                      onChange={(next) => {
                        setAutoBackupOn(next);
                        setAutoBackupEnabled(next);
                        addToast({
                          title: next ? 'Auto-Backup Enabled' : 'Auto-Backup Paused',
                          description: next
                            ? `Daily encrypted backups will be saved (${autoBackupDays}-day retention).`
                            : 'Automatic backup on lock has been turned off.',
                          variant: 'default',
                        });
                      }}
                    />
                  )}
                </div>

                {(caps.isTauriDesktop || caps.isAndroidNative) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
                    <div className="space-y-0.5">
                      <span className="text-text-secondary">
                        Last Auto-Backup:{' '}
                        <span className="font-mono text-text-primary">
                          {lastBackupMeta.lastAt
                            ? new Date(lastBackupMeta.lastAt).toLocaleString()
                            : 'Not backed up yet today'}
                        </span>
                      </span>
                      {lastBackupMeta.lastError && (
                        <p className="text-[11px] text-amber-500">
                          Last error: {lastBackupMeta.lastError}
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={isBackingUpNow}
                      onClick={async () => {
                        setIsBackingUpNow(true);
                        try {
                          const res = await appVaultService.triggerAutoBackupNow();
                          setLastBackupMeta(getLastAutoBackupMeta());
                          if (res.ok) {
                            addToast({
                              title: 'Auto-Backup Saved',
                              description: `Saved ${res.filename ?? 'encrypted backup'}.`,
                              variant: 'success',
                            });
                          } else {
                            addToast({
                              title: 'Backup Skipped / Failed',
                              description: res.error ?? 'Could not save rolling backup.',
                              variant: 'warning',
                            });
                          }
                        } finally {
                          setIsBackingUpNow(false);
                        }
                      }}
                      className="text-xs gap-1.5"
                    >
                      <span>Backup Now</span>
                    </Button>
                  </div>
                )}

                {caps.isWebBrowser ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-ink/85 leading-relaxed">
                    <strong className="text-amber-500">Browser Storage Notice:</strong> On the web, your encrypted vault is stored inside this browser&apos;s local IndexedDB. Clearing browser cache/site data or uninstalling this browser will permanently delete your local vault. Browser security prevents silent background file writes — please download an encrypted <code className="font-mono">.aegisvault</code> backup regularly.
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                      <span>Keep latest (days):</span>
                      {([3, 7, 14] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => {
                            setAutoBackupDays(count);
                            setAutoBackupMaxDays(count);
                            addToast({
                              title: 'Backup Retention Updated',
                              description: `Keeping latest ${count} daily auto-backups (default 7).`,
                              variant: 'default',
                            });
                          }}
                          className={`px-2 py-1 rounded-md border text-xs font-mono cursor-pointer ${
                            autoBackupDays === count
                              ? 'border-accent bg-accent/15 text-accent font-semibold'
                              : 'border-border bg-surface hover:border-accent/50'
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                      <span className="text-[11px] font-mono text-ink/55">
                        {caps.isTauriDesktop ? 'Documents/AegisVault/Auto-Backups/' : 'Downloads/AegisVault/'}
                      </span>
                    </div>

                    {caps.isTauriDesktop && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            const { openBackupFolder } = await import('@/lib/platform/nativeFileSaver');
                            await openBackupFolder();
                          } catch (err) {
                            addToast({
                              title: 'Could Not Open Folder',
                              description:
                                err instanceof Error
                                  ? err.message
                                  : 'Unable to open Documents/AegisVault/Auto-Backups/.',
                              variant: 'danger',
                            });
                          }
                        }}
                        className="text-xs gap-1.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Backup Folder</span>
                      </Button>
                    )}
                </div>
                )}
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: APPEARANCE & ACCESSIBILITY */}
          {activeSettingsSection === 'appearance' && (
          <>
          {/* Appearance Settings */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Appearance & Theming</CardTitle>
              <CardDescription className="text-xs">
                Choose your preferred visual theme and accent palette. Supports high-contrast light and dark modes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => handleThemeChange('dark')}
                  className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
                    theme === 'dark'
                      ? 'border-accent bg-accent/10 text-accent font-semibold'
                      : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Moon className="h-5 w-5" />
                  <span>Dark</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange('light')}
                  className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
                    theme === 'light'
                      ? 'border-accent bg-accent/10 text-accent font-semibold'
                      : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Sun className="h-5 w-5" />
                  <span>Light</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange('system')}
                  className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
                    theme === 'system'
                      ? 'border-accent bg-accent/10 text-accent font-semibold'
                      : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Laptop className="h-5 w-5" />
                  <span>System</span>
                </button>
              </div>

              {/* Theme Palette Chooser + Custom Accent Engine */}
              <div className="pt-3 border-t border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-ink">Theme Palette &amp; Readability Engine</label>
                  <div className="flex items-center gap-2">
                    {highContrast && (
                      <Badge variant="accent" className="text-xs gap-1">
                        <Contrast className="h-3 w-3" />
                        <span>High Contrast Active</span>
                      </Badge>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAccentPicker(true)}
                      className="gap-1.5 text-[13px]"
                    >
                      <Palette className="h-3.5 w-3.5 text-accent" />
                      <span>Custom Color Picker…</span>
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {[
                    { id: 'cyan', name: 'Luma Cyan', color: '#0ea5e9' },
                    { id: 'proton', name: 'Proton Violet', color: '#6d4aff' },
                    { id: 'indigo', name: 'Linear Indigo', color: '#5865f2' },
                    { id: 'slate', name: 'Titanium Slate', color: '#38bdf8' },
                    { id: 'amber', name: 'Sunset Amber', color: '#d97706' },
                    { id: 'pine', name: 'Botanical Pine', color: '#12855a' },
                  ].map((p) => {
                    const isSelected = themePalette === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setThemePalette(p.id as ThemePalette);
                          addToast({
                            title: 'Theme palette updated',
                            description: `Switched to ${p.name}.`,
                          });
                        }}
                        className={`flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border text-[13px] font-medium transition-all cursor-pointer ${
                          isSelected
                            ? 'border-accent bg-accent/15 text-accent font-bold shadow-xs'
                            : 'border-border bg-background/60 text-text-secondary hover:text-ink'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="truncate">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
                {themePalette === 'custom' && (
                  <p className="text-[13px] text-text-secondary">
                    Active custom accent: <code className="font-mono text-accent">{customAccentHex}</code> (auto-tuned for readability).
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: SESSION SAFETY & AUTO-LOCK */}
          {activeSettingsSection === 'security' && (
          <>
          {/* Session Safety & Inactivity Auto-Lock */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Session Safety & Auto-Lock</CardTitle>
              <CardDescription className="text-xs">
                Automatically lock vault and purge decrypted key material from memory when inactive.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Auto-Lock Inactivity Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Inactivity Auto-Lock</p>
                    <p className="text-xs text-text-secondary">Wipes decrypted memory session after idle time</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '1m', val: 1 },
                    { label: '5m', val: 5 },
                    { label: '10m', val: 10 },
                    { label: '15m', val: 15 },
                    { label: '30m', val: 30 },
                    { label: 'Never', val: 0 },
                  ].map((item) => (
                    <Button
                      key={item.val}
                      size="sm"
                      variant={autoLockMinutes === item.val ? 'default' : 'outline'}
                      onClick={async () => {
                        setAutoLockMinutes(item.val);
                        try {
                          await appVaultService.updateSettings({ autoLockMinutes: item.val });
                        } catch {
                          // fallback if locked
                        }
                        addToast({
                          title: 'Auto-lock updated',
                          description:
                            item.val > 0
                              ? `Vault will lock after ${item.val} minutes of inactivity.`
                              : 'Auto-lock disabled.',
                        });
                      }}
                      className="h-8 px-2.5 text-xs"
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Clipboard Auto-Clear Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border">
                <div className="flex items-center gap-3">
                  <Clipboard className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Clipboard Auto-Clear</p>
                    <p className="text-xs text-text-secondary">Wipes copied passwords and secrets from OS clipboard</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '10s', val: 10 },
                    { label: '20s', val: 20 },
                    { label: '30s (Default)', val: 30 },
                    { label: '60s', val: 60 },
                    { label: 'Never', val: 0 },
                  ].map((item) => (
                    <Button
                      key={item.val}
                      size="sm"
                      variant={clipboardClearSeconds === item.val ? 'default' : 'outline'}
                      onClick={async () => {
                        setClipboardClearSeconds(item.val);
                        try {
                          await appVaultService.updateSettings({ clearClipboardSeconds: item.val });
                        } catch {
                          // fallback if locked
                        }
                        addToast({
                          title: 'Clipboard timeout updated',
                          description:
                            item.val > 0
                              ? `Copied secrets will auto-clear in ${item.val} seconds.`
                              : 'Clipboard auto-clear disabled.',
                        });
                      }}
                      className="h-8 px-2.5 text-xs"
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Lock on Visibility Change Toggle */}
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
                <div className="flex items-center gap-3">
                  <EyeOff className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Lock on Tab Switch / Window Blur</p>
                    <p className="text-xs text-text-secondary">
                      Immediately locks the vault when you switch browser tabs or minimize window
                    </p>
                  </div>
                </div>

                <SquashSwitch
                  checked={lockOnVisibilityHidden}
                  label="Lock on tab switch or window blur"
                  onChange={async (enabled) => {
                    setLockOnVisibilityHidden(enabled);
                    try {
                      await appVaultService.updateSettings({ lockOnVisibilityHidden: enabled });
                    } catch {
                      // fallback if locked
                    }
                    addToast({
                      title: 'Visibility protection updated',
                      description: enabled
                        ? 'Vault will lock immediately when switching tabs or minimizing.'
                        : 'Tab switch locking disabled.',
                    });
                  }}
                />
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: SHARING & LEGACY */}
          {activeSettingsSection === 'sharing' && (
          <>
          {/* Family & Peer Encrypted Sharing */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Granular Sharing & Family Packages</CardTitle>
                <Badge variant="accent">End-to-End Encrypted</Badge>
              </div>
              <CardDescription className="text-xs">
                Share full vaults, specific folders, or selected credentials using independent sharing passphrases. Your master passphrase is never revealed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                      <Share2 className="h-4 w-4 text-accent" />
                      <span>Export Encrypted Package</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Bundle and encrypt items with a custom recipient passphrase and role assignment.
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowExportShareModal(true)}
                    className="w-full gap-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Create .aegispkg</span>
                  </Button>
                </div>

                <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                      <Upload className="h-4 w-4 text-accent" />
                      <span>Import Sharing Package</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Decrypt incoming .aegispkg bundles and merge items into your current vault.
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowImportShareModal(true)}
                    className="w-full gap-1.5 text-xs"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import .aegispkg</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: ZERO-KNOWLEDGE SYNC */}
          {SHOW_SYNC_UI && activeSettingsSection === 'sync' && (
          <>
          {/* Zero-Knowledge BYO Sync */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Zero-Knowledge Sync</CardTitle>
                <Badge variant="accent">BYO Encrypted Sync</Badge>
              </div>
              <CardDescription className="text-xs">
                Sync only already-encrypted `.aegisvault` blobs across devices via your own WebDAV server, Google Drive AppData, or LAN QR.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                <span>
                  Status:{' '}
                  <strong className="text-text-primary">
                    {isSyncing ? 'Syncing…' : syncMeta ? 'Ready' : 'Not synced yet'}
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  {syncMeta
                    ? `Last synced: ${new Date(syncMeta.lastSyncedAt).toLocaleString()}`
                    : 'No sync history'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'webdav', label: 'WebDAV' },
                    { id: 'gdrive_appdata', label: 'Google Drive' },
                    { id: 'lan_qr', label: 'LAN QR' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSyncProviderId(opt.id)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      syncProviderId === opt.id
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {syncProviderId === 'webdav' && (
                <div className="space-y-2.5">
                  <Input
                    value={syncWebDavUrl}
                    onChange={(e) => setSyncWebDavUrl(e.target.value)}
                    placeholder="https://cloud.example.com/remote.php/dav/files/user/aegisvault.aegisvault"
                    aria-label="WebDAV file URL"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      value={syncWebDavUser}
                      onChange={(e) => setSyncWebDavUser(e.target.value)}
                      placeholder="WebDAV username (optional)"
                      aria-label="WebDAV username"
                    />
                    <Input
                      type="password"
                      value={syncWebDavPass}
                      onChange={(e) => setSyncWebDavPass(e.target.value)}
                      placeholder="WebDAV app password"
                      aria-label="WebDAV password"
                    />
                  </div>
                </div>
              )}

              {syncProviderId === 'gdrive_appdata' && (
                <Input
                  type="password"
                  value={syncDriveToken}
                  onChange={(e) => setSyncDriveToken(e.target.value)}
                  placeholder="Google OAuth PKCE access token (drive.appdata)"
                  aria-label="Google Drive OAuth token"
                />
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="password"
                  value={syncPassphrase}
                  onChange={(e) => setSyncPassphrase(e.target.value)}
                  placeholder="Encrypted sync passphrase (min 12 chars)…"
                  aria-label="Sync encryption passphrase"
                  className="flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSyncNow}
                  isLoading={isSyncing}
                  className="min-h-[40px] px-4 gap-1.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Sync Now</span>
                </Button>
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: SHARING & LEGACY (EMERGENCY ACCESS) */}
          {activeSettingsSection === 'sharing' && (
          <>
          {/* Emergency Access & Digital Legacy */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Emergency Access & Digital Legacy</CardTitle>
                <Badge variant="accent">Zero-Knowledge Grants</Badge>
              </div>
              <CardDescription className="text-xs">
                Designate trusted beneficiaries or legal executors with encrypted grant tokens, security waiting periods, and physical cold storage kits.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Digital Emergency Grants */}
                <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                      <Users className="h-4 w-4 text-accent" />
                      <span>Trusted Beneficiaries</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Create encrypted emergency packages with custom waiting notices (0 to 30 days) and PIN protection.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => setShowEmergencyAccessModal(true)}
                      className="flex-1 gap-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Manage Contacts</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowEmergencyUnlockModal(true)}
                      className="gap-1.5 text-xs cursor-pointer"
                      title="Beneficiary Unlock Tool"
                    >
                      <Key className="h-3.5 w-3.5" />
                      <span>Unlock Tool</span>
                    </Button>
                  </div>
                </div>

                {/* Printable Cold Emergency Kit */}
                <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                      <Printer className="h-4 w-4 text-accent" />
                      <span>Physical Cold Kit</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Print an offline recovery document for a physical safe or safety deposit box with recovery phrase and critical items.
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowEmergencyKitModal(true)}
                    className="w-full gap-1.5 text-xs cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Print Emergency Kit</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          </>
          )}

          {/* SECTION: SHORTCUTS, AUDIT & VAULT DATA */}
          {activeSettingsSection === 'system' && (
          <>
          {/* Dynamic Keyboard Shortcuts Management (Desktop & Web only) */}
          {caps.supportsKeyboardShortcuts && (
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Keyboard className="h-5 w-5 text-accent" />
                  <CardTitle className="text-base font-semibold">Keyboard Shortcuts & Hotkeys</CardTitle>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetShortcuts}
                  className="h-8 text-xs gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Defaults</span>
                </Button>
              </div>
              <CardDescription className="text-xs">
                Customize hotkeys for navigation, global search, and instant emergency locking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div className="rounded-xl border border-line bg-card divide-y divide-line overflow-hidden shadow-xs">
                {shortcuts.map((sc) => {
                  const keys = formatShortcut(sc.currentKey);
                  return (
                    <div
                      key={sc.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-moss/40 transition-colors"
                    >
                      <div className="space-y-0.5 min-w-0 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">{sc.title}</span>
                          <span className="text-[10px] font-mono text-ink/40 uppercase">
                            {sc.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink/55 truncate">
                          {sc.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center gap-1">
                          {keys.map((k, i) => (
                            <kbd
                              key={i}
                              className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-line bg-moss px-1.5 font-mono text-[10px] font-bold text-ink shadow-xs"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStartEdit(sc)}
                          className="h-7 px-2 text-xs text-accent hover:text-accent font-medium cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 mr-1" />
                          <span>Edit</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          )}

          {/* Security Diagnostics & Information */}
          <Card className="border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Security Architecture & Audit</CardTitle>
                <Badge variant="success">SAIF Compliant</Badge>
              </div>
              <CardDescription className="text-xs">
                Verified cryptographic specifications and privacy guarantees.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <Cpu className="h-4 w-4 text-accent" />
                    <span>Key Derivation (KDF)</span>
                  </div>
                  <p className="text-text-secondary">Argon2id (64MB memory-hard)</p>
                </div>

                <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <Shield className="h-4 w-4 text-accent" />
                    <span>Primary Vault Cipher</span>
                  </div>
                  <p className="text-text-secondary">XChaCha20-Poly1305 IETF (256-bit)</p>
                </div>

                <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <HardDrive className="h-4 w-4 text-accent" />
                    <span>Storage Engine</span>
                  </div>
                  <p className="text-text-secondary">
                    {caps.isTauriDesktop
                      ? 'Local Encrypted SQLite Storage (Desktop)'
                      : caps.isAndroidNative
                        ? 'Local Native SQLite + Android Keystore'
                        : 'Local IndexedDB Storage Port'}
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <WifiOff className="h-4 w-4 text-accent" />
                    <span>Network Policy</span>
                  </div>
                  <p className="text-text-secondary">0 requests / strictly offline</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Vault Identity, 3-Step Tour & Developer Contact */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Vault Name &amp; Guided Tour</CardTitle>
                <Badge variant="outline">v{CURRENT_APP_VERSION}</Badge>
              </div>
              <CardDescription className="text-xs">
                Rename your primary vault or replay the 3-step onboarding walkthrough anytime.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-semibold text-text-primary">Primary Vault Name</label>
                  <Input
                    value={primaryVaultNameInput}
                    onChange={(e) => setPrimaryVaultNameInput(e.target.value)}
                    placeholder="Personal Vault"
                    disabled={isRenamingPrimary}
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={isRenamingPrimary}
                  disabled={!primaryVaultNameInput.trim()}
                  onClick={async () => {
                    setIsRenamingPrimary(true);
                    try {
                      await appVaultService.renamePrimaryVault(primaryVaultNameInput.trim());
                      addToast({
                        title: 'Vault Renamed',
                        description: `Primary vault renamed to "${primaryVaultNameInput.trim()}".`,
                        variant: 'success',
                      });
                    } catch (err) {
                      addToast({
                        title: 'Rename Failed',
                        description: err instanceof Error ? err.message : 'Could not rename vault.',
                        variant: 'danger',
                      });
                    } finally {
                      setIsRenamingPrimary(false);
                    }
                  }}
                >
                  Save Vault Name
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-text-primary flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-accent" />
                    <span>3-Step Product Tour</span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    Reopen the quick walkthrough for vault tabs, Bank Hub linking, and offline encryption backups.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowTourModal(true)}
                  className="shrink-0 text-xs gap-1.5"
                >
                  <Compass className="h-3.5 w-3.5 text-accent" />
                  <span>Open Tour</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Feedback, Bug Reports, Developer Notice & Updates */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquarePlus className="h-5 w-5 text-accent" />
                  <CardTitle className="text-base font-semibold">Feedback, Bug Reports &amp; Contact</CardTitle>
                </div>
                <Badge variant="accent">v{CURRENT_APP_VERSION}</Badge>
              </div>
              <CardDescription className="text-xs">
                Spotted an issue or want a new feature? Reach out directly or check GitHub for developer notices &amp; updates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface-subtle cursor-pointer select-none">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-text-primary">
                    Background Update &amp; Notice Checks (GitHub)
                  </div>
                  <p className="text-[11px] text-text-secondary">
                    On by default — only checks GitHub for app updates &amp; developer notices (zero telemetry or data sent).
                  </p>
                </div>
                <SquashSwitch
                  checked={bgGithubSync}
                  label="Background update and notice checks"
                  onChange={(next) => {
                    setBackgroundGithubSyncEnabled(next);
                    setBgGithubSync(next);
                  }}
                />
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://github.com/Krrish1411/AegisVault/issues/new"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-90 transition-opacity"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>Report Bug / Feature Request (GitHub)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <a
                  href="https://www.instagram.com/krrish_1411/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-surface-subtle text-ink text-xs font-semibold hover:border-accent/50 transition-colors"
                >
                  <span>Instagram (@krrish_1411)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenDeveloperNotice}
                  className="text-xs gap-1.5"
                >
                  <Bell className="h-3.5 w-3.5 text-accent" />
                  <span>Developer Notice</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  isLoading={isCheckingUpdates}
                  onClick={handleCheckUpdates}
                  className="text-xs gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-accent" />
                  <span>Check Updates</span>
                </Button>
              </div>
              <p className="text-[11px] text-text-muted">
                Zero background tracking: AegisVault never sends telemetry or logs. Notices (6h) and release checks (1h) fetch only static public GitHub metadata.
              </p>
            </CardContent>
          </Card>

          {/* Danger Zone: Data & Vault Management */}
          <Card className="vault-panel border-border bg-surface">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Bin</CardTitle>
              <CardDescription className="text-xs">
                Deleted items wait here for 30 days, so you can bring them back.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button size="sm" variant="outline" onClick={() => setTrashOpen(true)} className="min-h-[44px] sm:min-h-9">
                Open the bin
              </Button>
            </CardContent>
          </Card>

          <Card className="border-danger/30 bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold text-danger">Danger Zone: Data & Vault Management</CardTitle>
                <Badge variant="danger">Irreversible Actions</Badge>
              </div>
              <CardDescription className="text-xs">
                Purge all inserted records to reset your vault, or permanently destroy the entire encrypted local database.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Clear All Data */}
                <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                      <Trash2 className="h-4 w-4 text-warning" />
                      <span>Clear All Vault Records</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      Deletes all credentials, cards, bank accounts, and notes while preserving your master password and vault configuration.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowClearDataModal(true)}
                    className="w-full text-xs text-warning border-warning/30 hover:bg-warning/10"
                  >
                    Clear All Data
                  </Button>
                </div>

                {/* Purge Entire Vault */}
                <div className="p-4 rounded-lg border border-danger/30 bg-danger/5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-danger">
                      <AlertTriangle className="h-4 w-4 text-danger" />
                      <span>Delete Entire Vault Database</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      {caps.isTauriDesktop
                        ? 'Permanently wipes the entire encrypted local SQLite vault database, all keys, and settings from this device.'
                        : caps.isAndroidNative
                          ? 'Permanently wipes the entire encrypted Android SQLite vault database, Keystore keys, and settings from this device.'
                          : 'Permanently wipes the entire encrypted IndexedDB database, all keys, and settings from this browser.'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setPurgeConfirmText('');
                      setShowPurgeVaultModal(true);
                    }}
                    className="w-full text-xs"
                  >
                    Delete Entire Vault
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* App Guide & Feature Tour Navigation Card */}
          <Card className="border-border bg-surface hover:border-accent/40 transition-colors shadow-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="h-5 w-5 text-accent" />
                  <CardTitle className="text-base font-semibold">App Guide & Feature Tour</CardTitle>
                </div>
                <Badge variant="accent">Interactive</Badge>
              </div>
              <CardDescription className="text-xs">
                Explore the visual feature tour, verified zero-cloud architecture, cryptographic engine specifications, and comparison matrix.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-line bg-surface-subtle">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-text-primary flex items-center gap-2">
                    <span>AegisVault Onboarding & Security Walkthrough</span>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Review how AegisVault safeguards credentials, bank accounts, UPI PINs, identities, and documents entirely on your device with zero cloud servers.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => navigate('/welcome')}
                  className="gap-2 shrink-0 text-xs font-semibold shadow-xs cursor-pointer"
                >
                  <span>Open Welcome Tour</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* About AegisVault & Creator */}
          <Card className="border-border bg-surface">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-accent" />
                  <CardTitle className="text-base font-semibold">About AegisVault</CardTitle>
                </div>
                <Badge variant="accent">v{CURRENT_APP_VERSION}</Badge>
              </div>
              <CardDescription className="text-xs">
                A password vault that stays on your device, encrypted with Argon2id and XChaCha20-Poly1305.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-line bg-surface-subtle">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-text-primary">
                    AegisVault Digital Locker
                  </div>
                  <p className="text-xs text-text-secondary">
                    Designed and built from the ground up for total data sovereignty. No cloud dependencies, no trackers, zero network transmission.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-accent/30 bg-accent/10 shadow-xs">
                    <Sparkles className="h-3.5 w-3.5 text-accent" />
                    <span className="text-xs text-text-secondary font-medium">Crafted by</span>
                    <span className="text-xs font-black tracking-wide text-accent">
                      Krish Patel
                    </span>
                  </div>
                  <BuyMeACoffeeButton size="sm" />
                </div>
              </div>
            </CardContent>
          </Card>
          </>
          )}
        </div>
      </div>

      {/* Custom Accent & Auto-Contrast Picker */}
      <AccentPickerModal open={showAccentPicker} onOpenChange={setShowAccentPicker} />

      {/* Clear All Data Confirmation Dialog */}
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowClearDataModal(false)}
              disabled={isClearing}
            >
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

      {/* Delete Entire Vault Confirmation Dialog */}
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
            <Input
              placeholder="DELETE"
              value={purgeConfirmText}
              onChange={(e) => setPurgeConfirmText(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPurgeVaultModal(false)}
              disabled={isPurging}
            >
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

      {/* Change Password Dialog */}
      <ChangePasswordModal
        open={showChangePasswordModal}
        onOpenChange={setShowChangePasswordModal}
      />

      {/* Export Backup Dialog */}
      <ExportBackupModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
      />

      {/* Import Backup Dialog */}
      <ImportBackupModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        onImported={() => {
          // Re-trigger any view updates if needed
        }}
      />

      {/* Export Share Dialog */}
      <ExportShareModal
        open={showExportShareModal}
        onOpenChange={setShowExportShareModal}
      />

      {/* Import Share Dialog */}
      <ImportShareModal
        open={showImportShareModal}
        onOpenChange={setShowImportShareModal}
      />

      {/* Emergency Cold Kit Dialog */}
      <EmergencyKitModal
        open={showEmergencyKitModal}
        onOpenChange={setShowEmergencyKitModal}
      />

      {/* Emergency Access & Contacts Dialog */}
      <EmergencyAccessModal
        open={showEmergencyAccessModal}
        onOpenChange={setShowEmergencyAccessModal}
      />

      {/* Emergency Beneficiary Unlock Dialog */}
      <EmergencyUnlockModal
        open={showEmergencyUnlockModal}
        onOpenChange={setShowEmergencyUnlockModal}
      />

      {/* External Password Manager Migration Dialog */}
      <ImportExternalModal
        open={showExternalImportModal}
        onOpenChange={setShowExternalImportModal}
      />

      {/* Vault Cryptographic Profile / KDF Upgrade Dialog */}
      <VaultUpgradeModal
        open={showVaultUpgradeModal}
        onOpenChange={setShowVaultUpgradeModal}
      />

      {/* Edit Shortcut Dialog */}
      <Dialog
        open={Boolean(editingShortcut)}
        onOpenChange={(open) => {
          if (!open) setEditingShortcut(null);
        }}
        title={`Customize Shortcut: ${editingShortcut?.title ?? ''}`}
        description="Press keys in the input box or type key combinations like mod, alt, ctrl, and shift."
      >
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-primary">
              Key Combination
            </label>
            <Input
              value={newKeyString}
              onChange={(e) => setNewKeyString(e.target.value.toLowerCase())}
              placeholder="e.g. mod+k, alt+1, mod+shift+g"
              onKeyDown={(e) => {
                if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
                e.preventDefault();
                const parts: string[] = [];
                if (e.metaKey || e.ctrlKey) parts.push('mod');
                if (e.altKey) parts.push('alt');
                if (e.shiftKey) parts.push('shift');
                parts.push(e.key.toLowerCase());
                setNewKeyString(parts.join('+'));
              }}
            />
            <p className="text-[11px] text-text-muted">
              Press any combination directly in the input above, or type manually (e.g. mod+k, alt+3).
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-text-muted">Preview:</span>
            <div className="flex items-center gap-1">
              {formatShortcut(newKeyString || 'mod+k').map((k, i) => (
                <kbd
                  key={i}
                  className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-md border border-line bg-moss px-2 font-mono text-xs font-bold text-ink shadow-xs"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-line">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (editingShortcut) {
                  setNewKeyString(editingShortcut.defaultKey);
                }
              }}
              className="text-xs gap-1 text-ink/70"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Use Default ({editingShortcut?.defaultKey})</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditingShortcut(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveEdit}
                className="text-xs"
              >
                Save Shortcut
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      {/* Export Unencrypted CSV Modal */}
      <ExportCsvModal open={showCsvExportModal} onOpenChange={setShowCsvExportModal} />

      {/* 3-Step Product Tour Modal */}
      <OnboardingTourModal open={showTourModal} onOpenChange={setShowTourModal} isDemoMode={isDemoMode} />

      {/* Developer Notice Modal */}
      {activeNotice && (
        <DeveloperNoticeModal
          open={showNoticeModal}
          onOpenChange={setShowNoticeModal}
          notice={activeNotice}
          onAcknowledge={() => {}}
        />
      )}

      {/* Update Available Modal */}
      {updateInfo && (
        <UpdateAvailableModal
          open={showUpdateModal}
          onOpenChange={setShowUpdateModal}
          updateInfo={updateInfo}
          onDismiss={() => {}}
        />
      )}

      {/* Master Password Step-Up Verification for Clear / Destroy Vault */}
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
              addToast({
                title: 'Vault Data Cleared',
                description: `Successfully deleted ${res.deletedCount} items.`,
                variant: 'default',
              });
            } finally {
              setIsClearing(false);
            }
          } else if (stepUpAction === 'purge') {
            setIsPurging(true);
            try {
              await appVaultService.purgeEntireVault();
              addToast({
                title: 'Vault Purged',
                description: 'All local encrypted data has been permanently removed.',
                variant: 'default',
              });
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
