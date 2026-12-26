import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { AlertTriangle, Lock, Fingerprint } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import { MasterPasswordMeter } from '@/ui/primitives/MasterPasswordMeter';
import { RecoverySetupModal } from '@/features/recovery/RecoverySetupModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { aegisBiometricClient } from '@/lib/native/biometrics';
import { validateMasterPassword } from '@/security/crypto/passwordPolicy';
import { setRecoveryCheckPending } from '@/lib/platform/recoveryReminder';
import { useUiStore } from '@/state/uiStore';

export interface CreateVaultModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateVaultModal({ open, onOpenChange }: CreateVaultModalProps) {
  const navigate = useNavigate();
  const addToast = useUiStore((state) => state.addToast);

  const [vaultName, setVaultName] = React.useState('Personal Vault');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = React.useState(false);

  // Recovery Modal State
  const [showRecoveryModal, setShowRecoveryModal] = React.useState(false);
  const [generatedPhrase, setGeneratedPhrase] = React.useState('');

  // Biometric Onboarding State (Android native)
  const [biometricAvailable, setBiometricAvailable] = React.useState(false);
  const [enableBiometricOnCreate, setEnableBiometricOnCreate] = React.useState(true);

  React.useEffect(() => {
    if (!open || !Capacitor.isNativePlatform()) return;
    let active = true;
    aegisBiometricClient
      .checkBiometricAvailability()
      .then((res) => {
        if (active) setBiometricAvailable(Boolean(res.available));
      })
      .catch(() => {
        if (active) setBiometricAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const validation = validateMasterPassword(password);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultName.trim()) {
      setError('Please enter a vault name');
      return;
    }
    if (!validation.isValid) {
      setError(validation.errors[0] || 'Master password does not meet security requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Master passwords do not match');
      return;
    }

    setIsCreating(true);
    setError(undefined);

    try {
      const result = await appVaultService.createVault({
        vaultName: vaultName.trim(),
        masterPassword: password,
      });
      setRecoveryCheckPending(true);

      let bioEnabledNow = false;
      if (Capacitor.isNativePlatform() && biometricAvailable && enableBiometricOnCreate) {
        try {
          await appVaultService.setupBiometricUnlock();
          bioEnabledNow = true;
        } catch {
          addToast({
            title: 'Biometric Setup Skipped',
            description: 'Vault created! You can enable Fingerprint / Face unlock anytime in Settings.',
            variant: 'default',
          });
        }
      }

      addToast({
        title: 'Your vault is ready',
        description: bioEnabledNow
          ? 'Fingerprint unlock is on. Next, write down your recovery words.'
          : 'Next, write down your recovery words.',
        variant: 'success',
      });

      setGeneratedPhrase(result.recoveryPhrase);
      onOpenChange(false);
      setShowRecoveryModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create vault');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Create your vault"
        description="Only you can open it. Your master password never leaves this device."
      >
        <form onSubmit={handleCreate} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label htmlFor="create-vault-name" className="text-[13px] font-semibold text-ink">
              Vault Name
            </label>
            <Input
              id="create-vault-name"
              data-autofocus
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="e.g. Personal Vault…"
              disabled={isCreating}
              required
            />
          </div>

          <div className="space-y-2.5">
            <label htmlFor="create-master-password" className="text-[13px] font-semibold text-ink">
              Master Password
            </label>

            <SecretInput
              id="create-master-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(undefined);
              }}
              placeholder="Enter a strong master password…"
              disabled={isCreating}
              allowCopy={false}
            />

            <p className="text-xs text-muted">
              Pick a memorable passphrase (4+ random words work great). This is the single key that unlocks your vault.
            </p>

            <MasterPasswordMeter validation={validation} isEmpty={password.length === 0} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="create-confirm-password" className="text-[13px] font-semibold text-ink">
              Confirm Master Password
            </label>
            <SecretInput
              id="create-confirm-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError(undefined);
              }}
              placeholder="Re-enter your master password…"
              disabled={isCreating}
              allowCopy={false}
            />
          </div>

          {error && <p className="text-[13px] font-medium text-danger" role="alert">{error}</p>}

          {Capacitor.isNativePlatform() && biometricAvailable && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent border border-accent/25">
                  <Fingerprint className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink leading-tight">
                    Enable Fingerprint / Face Unlock
                  </p>
                  <p className="text-[11px] text-text-secondary leading-snug mt-0.5">
                    Verify your fingerprint or face right now while creating your vault for instant unlock &amp; Android Autofill.
                  </p>
                </div>
              </div>
              <SquashSwitch
                size="sm"
                checked={enableBiometricOnCreate}
                label="Enable Fingerprint or Face Unlock after creating vault"
                onChange={setEnableBiometricOnCreate}
              />
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-[13px] leading-relaxed text-text-secondary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-ink">Nobody can reset a forgotten master password</p>
              <p>You&apos;ll get 24 recovery words next. Keep them on paper.</p>
              {!Capacitor.isNativePlatform() && !('__TAURI_INTERNALS__' in window) && (
                <p>
                  This vault lives in this browser. Clearing the browser&apos;s site data deletes it, so export a backup
                  after you add your first logins.
                </p>
              )}
            </div>
          </div>

          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2.5 border-t border-border bg-surface pb-1 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isCreating}
            >
              Cancel
            </Button>

            <Button type="submit" size="sm" isLoading={isCreating} disabled={isCreating} className="gap-2">
              <Lock className="h-3.5 w-3.5" />
              <span>Create vault</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* 24-Word BIP39 Recovery Phrase Confirmation Flow */}
      <RecoverySetupModal
        open={showRecoveryModal}
        onOpenChange={setShowRecoveryModal}
        recoveryPhrase={generatedPhrase}
        onConfirmed={() => {
          setShowRecoveryModal(false);
          navigate('/dashboard');
        }}
      />
    </>
  );
}
