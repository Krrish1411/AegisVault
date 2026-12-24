import * as React from 'react';
import { useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Dialog } from '@/ui/primitives/Dialog';
import { useUiStore } from '@/state/uiStore';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/ui/primitives/Card';
import { StatusIndicator } from '@/ui/primitives/StatusIndicator';
import { RecoveryUnlockModal } from '@/features/recovery/RecoveryUnlockModal';
import { CreateVaultModal } from '@/features/onboarding/CreateVaultModal';
import { EmergencyUnlockModal } from '@/features/emergency/EmergencyUnlockModal';
import { ImportBackupModal } from '@/features/backup/ImportBackupModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { useSessionStore } from '@/state/sessionStore';
import { preloadVaultScreens } from '@/app/router';
import { AuthenticationFailedError, VaultNotFoundError } from '@/lib/errors/VaultError';

export function UnlockScreen() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const [password, setPassword] = React.useState('');
  const [hasBiometric, setHasBiometric] = React.useState(false);
  const [showResetModal, setShowResetModal] = React.useState(false);
  const [resetConfirmText, setResetConfirmText] = React.useState('');
  const [isResettingVault, setIsResettingVault] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isUnlocking, setIsUnlocking] = React.useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = React.useState(false);
  const [showEmergencyUnlockModal, setShowEmergencyUnlockModal] = React.useState(false);
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [showRestoreModal, setShowRestoreModal] = React.useState(false);
  const [hasVault, setHasVault] = React.useState<boolean | null>(null);

  const vaultName = useSessionStore((state) => state.vaultName) ?? 'Personal Vault';

  const triggerBiometricUnlock = React.useCallback(async () => {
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
      if (!msg.toLowerCase().includes('cancel') && !msg.toLowerCase().includes('password')) {
        setError(msg);
      }
    } finally {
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
                  There is no encrypted vault stored on this device yet. Create a new local vault or restore a backup.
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
                  <span>Restore from .aegisvault Backup</span>
                </Button>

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
                        onClick={triggerBiometricUnlock}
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
                <span>Restore from .aegisvault Backup</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEmergencyUnlockModal(true)}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-muted hover:text-accent transition-colors cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Emergency Beneficiary Access</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/welcome')}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-text-secondary hover:text-ink transition-colors cursor-pointer mt-1"
              >
                <ArrowLeft className="h-4 w-4 text-accent" />
                <span>Back to Welcome &amp; Downloads</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetConfirmText('');
                  setShowResetModal(true);
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-3 gap-1.5 text-[13px] font-medium text-danger/90 hover:text-danger transition-colors cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete / Reset Vault on This Device</span>
              </button>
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
      <EmergencyUnlockModal
        open={showEmergencyUnlockModal}
        onOpenChange={setShowEmergencyUnlockModal}
      />

      {/* Create Vault Modal */}
      <CreateVaultModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
      />

      {/* Fresh-Device Backup Restore Modal */}
      <ImportBackupModal
        open={showRestoreModal}
        onOpenChange={setShowRestoreModal}
        freshDeviceMode
        onImported={() => navigate('/dashboard')}
      />

      {/* Delete / Reset Corrupted Vault Confirmation Dialog */}
      <Dialog
        open={showResetModal}
        onOpenChange={(open) => {
          if (!isResettingVault) setShowResetModal(open);
        }}
        title="Delete Vault on This Device?"
        description="This permanently wipes the local encrypted vault database so you can create a new vault or restore a .aegisvault backup. Your exported backup files are NOT affected."
      >
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label htmlFor="reset-confirm-input" className="text-xs font-medium text-text-secondary">
              Type <span className="font-mono font-bold text-danger">DELETE</span> to confirm
            </label>
            <input
              id="reset-confirm-input"
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={isResettingVault}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-ink focus:outline-none focus:ring-2 focus:ring-danger/40"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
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
              disabled={resetConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={async () => {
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
              }}
            >
              Delete Local Vault
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
