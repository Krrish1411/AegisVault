import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import {
  Shield,
  ArrowRight,
  LifeBuoy,
  Lock,
  ShieldAlert,
  Plus,
  Fingerprint,
  Upload,
  ArrowLeft,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Dialog } from '@/ui/primitives/Dialog';
import { HoldToConfirmButton } from '@/ui/primitives/HoldToConfirmButton';
import { useUiStore } from '@/state/uiStore';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/ui/primitives/Card';
import { StatusIndicator } from '@/ui/primitives/StatusIndicator';
import { RecoveryUnlockModal } from '@/features/recovery/RecoveryUnlockModal';
import { CreateVaultModal } from '@/features/onboarding/CreateVaultModal';
const EmergencyUnlockModal = React.lazy(() =>
  import('@/features/emergency/EmergencyUnlockModal').then((m) => ({
    default: m.EmergencyUnlockModal,
  }))
);
const ImportBackupModal = React.lazy(() =>
  import('@/features/backup/ImportBackupModal').then((m) => ({
    default: m.ImportBackupModal,
  }))
);
import { appVaultService } from '@/application/services/AppVaultService';
import { aegisBiometricClient } from '@/lib/native/biometrics';
import { useSessionStore } from '@/state/sessionStore';
import { preloadVaultScreens } from '@/app/router';
import { AuthenticationFailedError, VaultNotFoundError } from '@/lib/errors/VaultError';

export function UnlockScreen() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const [password, setPassword] = React.useState('');
  const [hasBiometric, setHasBiometric] = React.useState(false);
  const [showResetModal, setShowResetModal] = React.useState(false);
  const [showDangerZone, setShowDangerZone] = React.useState(false);
  const [resetConfirmText, setResetConfirmText] = React.useState('');
  const [resetPassword, setResetPassword] = React.useState('');
  const [resetAuthError, setResetAuthError] = React.useState<string | null>(null);
  const [resetEmergencyMode, setResetEmergencyMode] = React.useState(false);
  const [isResettingVault, setIsResettingVault] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isUnlocking, setIsUnlocking] = React.useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = React.useState(false);
  const [showEmergencyUnlockModal, setShowEmergencyUnlockModal] = React.useState(false);
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [showRestoreModal, setShowRestoreModal] = React.useState(false);
  const [hasVault, setHasVault] = React.useState<boolean | null>(null);

  const vaultName = useSessionStore((state) => state.vaultName) ?? 'Personal Vault';
  const biometricInFlightRef = React.useRef(false);
  const biometricDismissedRef = React.useRef(false);

  const triggerBiometricUnlock = React.useCallback(async (isManual = false) => {
    if (biometricInFlightRef.current) return;
    if (isManual) biometricDismissedRef.current = false;
    biometricInFlightRef.current = true;
    setIsUnlocking(true);
    setError(undefined);
    try {
      await Promise.race([
        appVaultService.unlockWithBiometric(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Biometric prompt timed out. Please try again or use your Master Password.')), 12000)
        ),
      ]);
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      if (lower.includes('cancel') || lower.includes('password') || lower.includes('negative') || lower.includes('user')) {
        biometricDismissedRef.current = true;
      } else {
        setError(msg);
      }
    } finally {
      biometricInFlightRef.current = false;
      setIsUnlocking(false);
    }
  }, [navigate]);

  // If already unlocked, redirect to dashboard
  const status = useSessionStore((state) => state.status);
  React.useEffect(() => {
    if (status === 'unlocked') {
      navigate('/dashboard');
    }
  }, [status, navigate]);

  // Check if vault exists in storage, and warm vault-screens chunk while user unlocks
  React.useEffect(() => {
    void preloadVaultScreens();
    appVaultService.isVaultCreated().then(async (exists) => {
      setHasVault(exists);
      if (exists) {
        const bioConfigured = appVaultService.hasBiometricUnlock();
        setHasBiometric(bioConfigured);

        if (bioConfigured && document.visibilityState === 'visible') {
          setTimeout(() => {
            if (document.visibilityState === 'visible') {
              void triggerBiometricUnlock();
            }
          }, 300);
        }
      }
    });
  }, [triggerBiometricUnlock]);

  // Auto-prompt biometrics again when switching back to AegisVault on Android
  React.useEffect(() => {
    if (!hasVault || !hasBiometric || status === 'unlocked') return;

    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleAutoPrompt = () => {
      if (document.visibilityState !== 'visible') return;
      if (biometricInFlightRef.current || biometricDismissedRef.current) return;
      if (showResetModal || showRecoveryModal || showEmergencyUnlockModal || showRestoreModal || showCreateModal) {
        return;
      }
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        if (
          document.visibilityState === 'visible' &&
          !biometricInFlightRef.current &&
          !biometricDismissedRef.current &&
          useSessionStore.getState().status !== 'unlocked'
        ) {
          void triggerBiometricUnlock(false);
        }
      }, 250);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        biometricDismissedRef.current = false;
        if (resumeTimer) {
          clearTimeout(resumeTimer);
          resumeTimer = null;
        }
      } else {
        scheduleAutoPrompt();
      }
    };

    const onWindowFocus = () => {
      scheduleAutoPrompt();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    return () => {
      if (resumeTimer) clearTimeout(resumeTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [
    hasVault,
    hasBiometric,
    status,
    showResetModal,
    showRecoveryModal,
    showEmergencyUnlockModal,
    showRestoreModal,
    showCreateModal,
    triggerBiometricUnlock,
  ]);

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Please enter your master password');
      return;
    }

    setIsUnlocking(true);
    setError(undefined);

    try {
      await appVaultService.unlockVault({
        masterPassword: password,
      });

      navigate('/dashboard');
    } catch (err) {
      if (err instanceof VaultNotFoundError) {
        setHasVault(false);
        setError('No vault found on this device. Please create a new vault to continue.');
      } else if (err instanceof AuthenticationFailedError) {
        setError('Incorrect master password. Please try again.');
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([15, 40, 15]);
        }
      } else {
        setError(err instanceof Error ? err.message : 'Failed to unlock vault');
      }
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <>
      <div className="flex min-h-screen w-full overflow-x-hidden safe-area-top safe-area-bottom flex-col items-center justify-center page-bg px-4 py-10 text-ink select-none">
        {/* Gateway Canvas */}
        <div className="w-full max-w-[420px] mx-auto space-y-6 anim-fade-up">
          {/* Brand Shield Header */}
          <div className="text-center space-y-2.5">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent border border-accent/25 shadow-sm mx-auto">
              <Shield className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-display font-extrabold tracking-tight text-ink">
              AegisVault
            </h1>
            <div className="flex items-center justify-center">
              <StatusIndicator status="offline" label="Local Vault · Offline Safe" />
            </div>
          </div>

          {/* Conditional Card: No Vault Found vs Decrypt Form */}
          {hasVault === false ? (
            /* No Vault Found State */
            <Card className="vault-panel rounded-2xl p-2 text-center">
              <CardHeader className="text-center pb-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/25 mb-2">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-display font-bold text-ink">
                  No Vault Found
                </CardTitle>
                <CardDescription className="text-sm text-text-secondary max-w-xs mx-auto leading-relaxed pt-1">
                  No vault is set up on this device yet. Create a new vault or restore an existing backup file.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 pt-1">
                <Button
                  onClick={() => setShowCreateModal(true)}
                  className="w-full min-h-[48px] gap-2 text-sm font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create New Vault</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRestoreModal(true)}
                  className="w-full min-h-[48px] gap-2 text-sm font-semibold"
                >
                  <Upload className="h-4 w-4" />
                  <span>Restore from Backup File (.aegisvault)</span>
                </Button>

                <button
                  type="button"
                  onClick={() => setShowEmergencyUnlockModal(true)}
                  className="inline-flex w-full items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  <ShieldAlert className="h-4 w-4 text-accent" />
                  <span>Open an emergency access file</span>
                </button>

                <div className="pt-2 border-t border-line/60 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => navigate('/welcome')}
                    className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] text-text-secondary hover:text-ink transition-colors cursor-pointer font-medium"
                  >
                    <span>Explore AegisVault</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* Active Vault Unlock Card */
            <Card className="vault-panel rounded-2xl p-2">
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-lg font-display font-bold text-ink">{vaultName}</CardTitle>
                <CardDescription className="text-sm text-text-secondary">
                  Decrypt your vault locally
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handlePasswordUnlock} className="space-y-4">
                  {hasBiometric && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void triggerBiometricUnlock(true)}
                        disabled={isUnlocking}
                        className="w-full min-h-[48px] gap-2 border-accent/40 text-accent hover:bg-accent/10 text-sm font-semibold"
                      >
                        <Fingerprint className="h-4 w-4" />
                        <span>Unlock with Fingerprint / Face ID</span>
                      </Button>
                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-line" />
                        <span className="shrink mx-3 text-[13px] font-medium text-text-muted">
                          or use Master Password
                        </span>
                        <div className="flex-grow border-t border-line" />
                      </div>
                    </>
                  )}

                  <div className={`space-y-1.5 ${error ? 'anim-shake-error' : ''}`}>
                    <label htmlFor="master-password" className="text-[13px] font-semibold text-text-secondary">
                      Master Password
                    </label>
                    <SecretInput
                      id="master-password"
                      placeholder="Enter master password…"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(undefined);
                      }}
                      autoFocus
                      disabled={isUnlocking}
                    />
                    {error && <p className="text-[13px] text-danger font-medium">{error}</p>}
                  </div>

                  <Button
                    type="submit"
                    className="w-full min-h-[48px] gap-2 text-sm font-semibold"
                    isLoading={isUnlocking}
                  >
                    <Lock className="h-4 w-4" />
                    <span>Decrypt &amp; Unlock Vault</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Quiet Utility Links */}
          {hasVault !== false && (
            <div className="flex flex-col items-center gap-1 pt-1 text-center">
              <button
                type="button"
                onClick={() => setShowRecoveryModal(true)}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <LifeBuoy className="h-4 w-4 text-accent" />
                <span>Forgot password? Use 24-Word Recovery Phrase</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRestoreModal(true)}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4 text-accent" />
                <span>Restore from Backup File (.aegisvault)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEmergencyUnlockModal(true)}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-muted hover:text-accent transition-colors cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Open an emergency access file</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/welcome')}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-secondary hover:text-ink transition-colors cursor-pointer mt-1"
              >
                <ArrowLeft className="h-4 w-4 text-accent" />
                <span>{Capacitor.isNativePlatform() ? 'Back to Welcome' : 'Back to Welcome & Downloads'}</span>
              </button>
              <div className="pt-2 w-full flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setShowDangerZone((v) => !v)}
                  className="inline-flex items-center justify-center min-h-[36px] px-3 gap-1.5 text-xs font-medium text-text-muted hover:text-ink transition-colors cursor-pointer"
                >
                  <span>Trouble unlocking or corrupted vault?</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showDangerZone ? 'rotate-180' : ''}`} />
                </button>
                {showDangerZone && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetConfirmText('');
                      setResetPassword('');
                      setResetAuthError(null);
                      setResetEmergencyMode(false);
                      setShowResetModal(true);
                    }}
                    className="mt-1 inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-danger/90 hover:text-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete / Reset Vault on This Device</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recovery Unlock Modal */}
      <RecoveryUnlockModal
        open={showRecoveryModal}
        onOpenChange={setShowRecoveryModal}
        onRecovered={() => {
          setShowRecoveryModal(false);
          navigate('/dashboard');
        }}
      />

      {/* Beneficiary Emergency Unlock Modal */}
      {showEmergencyUnlockModal && (
        <React.Suspense fallback={null}>
          <EmergencyUnlockModal
            open={showEmergencyUnlockModal}
            onOpenChange={setShowEmergencyUnlockModal}
          />
        </React.Suspense>
      )}

      {/* Create Vault Modal */}
      <CreateVaultModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
      />

      {/* Fresh-Device Backup Restore Modal */}
      {showRestoreModal && (
        <React.Suspense fallback={null}>
          <ImportBackupModal
            open={showRestoreModal}
            onOpenChange={setShowRestoreModal}
            freshDeviceMode
            onImported={() => navigate('/dashboard')}
          />
        </React.Suspense>
      )}

      {/* Delete / Reset Corrupted Vault Confirmation Dialog */}
      <Dialog
        open={showResetModal}
        onOpenChange={(open) => {
          if (!isResettingVault) setShowResetModal(open);
        }}
        title="Delete Vault on This Device?"
        description="This permanently erases the vault saved on this device so you can start fresh or restore a backup file. Your exported .aegisvault backup files are NOT affected."
      >
        {(() => {
          const executePurge = async () => {
            setIsResettingVault(true);
            try {
              await appVaultService.purgeEntireVault();
              setShowResetModal(false);
              setHasVault(false);
              addToast({
                title: 'Local Vault Deleted',
                description: 'You can now create a fresh vault or restore from a backup.',
                variant: 'success',
              });
              navigate('/welcome');
            } finally {
              setIsResettingVault(false);
            }
          };

          if (!resetEmergencyMode) {
            return (
              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label htmlFor="reset-password-input" className="text-xs font-medium text-text-secondary">
                    Enter Master Password to authorize wipe
                  </label>
                  <SecretInput
                    id="reset-password-input"
                    value={resetPassword}
                    onChange={(e) => {
                      setResetPassword(e.target.value);
                      if (resetAuthError) setResetAuthError(null);
                    }}
                    placeholder="Master Password…"
                    disabled={isResettingVault}
                    allowCopy={false}
                  />
                </div>

                {resetAuthError && (
                  <p className="text-xs font-medium text-danger" role="alert">
                    {resetAuthError}
                  </p>
                )}

                {hasBiometric && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResettingVault}
                    className="w-full gap-2 border-danger/30 text-danger hover:bg-danger/10"
                    onClick={async () => {
                      setResetAuthError(null);
                      try {
                        const res = await aegisBiometricClient.unwrapSecretWithBiometric({
                          title: 'Authorize Vault Deletion',
                          subtitle: 'Verify fingerprint or face to permanently delete local vault',
                          negativeButtonText: 'Cancel',
                        });
                        if (res.success) {
                          await executePurge();
                        } else {
                          setResetAuthError(res.error || 'Biometric verification failed. Vault was NOT deleted.');
                        }
                      } catch {
                        setResetAuthError('Biometric verification cancelled. Vault was NOT deleted.');
                      }
                    }}
                  >
                    <Fingerprint className="h-4 w-4" />
                    <span>Verify with Fingerprint / Face to Delete</span>
                  </Button>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isResettingVault}
                    onClick={() => setShowResetModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isLoading={isResettingVault}
                    disabled={!resetPassword || isResettingVault}
                    onClick={async () => {
                      setResetAuthError(null);
                      setIsResettingVault(true);
                      try {
                        const ok = await appVaultService.verifyMasterPassword(resetPassword);
                        if (!ok) {
                          setResetAuthError('Incorrect master password. Vault was NOT deleted.');
                          return;
                        }
                        await executePurge();
                      } finally {
                        setIsResettingVault(false);
                      }
                    }}
                  >
                    Verify &amp; Delete Vault
                  </Button>
                </div>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setResetAuthError(null);
                      setResetConfirmText('');
                      setResetEmergencyMode(true);
                    }}
                    className="text-xs font-medium text-text-muted hover:text-danger underline-offset-2 hover:underline cursor-pointer"
                  >
                    Forgot master password or vault is corrupted?
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div className="space-y-4 pt-2">
              <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger leading-relaxed">
                Emergency wipe permanently erases all saved passwords and items on this device without asking for your password. Your exported <code className="font-mono">.aegisvault</code> backup files stay safe.
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reset-confirm-input" className="text-xs font-medium text-text-secondary">
                  Type <span className="font-mono font-bold text-danger">DELETE MY VAULT</span> to unlock wipe
                </label>
                <input
                  id="reset-confirm-input"
                  type="text"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="DELETE MY VAULT"
                  disabled={isResettingVault}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-ink focus:outline-none focus:ring-2 focus:ring-danger/40"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isResettingVault}
                  onClick={() => setResetEmergencyMode(false)}
                >
                  Back to Password Verification
                </Button>
                <HoldToConfirmButton
                  durationMs={3000}
                  disabled={resetConfirmText.trim().toUpperCase() !== 'DELETE MY VAULT' || isResettingVault}
                  onConfirm={() => {
                    void executePurge();
                  }}
                  label="Hold 3s to Permanently Wipe"
                  holdingLabel="Keep holding to wipe…"
                  className="bg-danger text-white hover:bg-danger/90"
                />
              </div>
            </div>
          );
        })()}
      </Dialog>
    </>
  );
}
