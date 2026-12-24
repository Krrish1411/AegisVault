import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Shield, Lock, Check, X, Fingerprint } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import { RecoverySetupModal } from '@/features/recovery/RecoverySetupModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { aegisBiometricClient } from '@/lib/native/biometrics';
import { validateMasterPassword } from '@/security/crypto/passwordPolicy';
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
        title: bioEnabledNow ? 'Vault & Biometrics Ready' : 'Vault Initialized',
        description: bioEnabledNow
          ? 'Your 256-bit vault is created and hardware Fingerprint unlock is active.'
          : 'Your 256-bit encrypted vault has been created with BIP39 recovery wrapping.',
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

  const checklist = [
    { label: 'Minimum 12 characters', ok: validation.requirements.minLength },
    { label: 'Lowercase letter (a-z)', ok: validation.requirements.hasLowercase },
    { label: 'Uppercase letter (A-Z)', ok: validation.requirements.hasUppercase },
    { label: 'Number (0-9)', ok: validation.requirements.hasNumber },
    { label: 'Special symbol (!@#$%...)', ok: validation.requirements.hasSymbol },
  ];

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Create Encrypted Vault"
        description="Your master password protects your 256-bit encryption key across all your vaults. It is never transmitted or persisted in plaintext."
      >
        <form onSubmit={handleCreate} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label htmlFor="create-vault-name" className="text-[13px] font-semibold text-ink">
              Vault Name
            </label>
            <Input
              id="create-vault-name"
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="e.g. Personal Vault…"
              disabled={isCreating}
              required
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <label htmlFor="create-master-password" className="text-[13px] font-semibold text-ink">
                Master Password
              </label>
              <span className="text-xs font-mono font-semibold text-accent tabular-nums shrink-0">
                {validation.score === 5 ? 'Strong (5/5)' : `${validation.score}/5 criteria met`}
              </span>
            </div>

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

            {/* Score progress bar */}
            <div className="grid grid-cols-5 gap-1.5 pt-0.5">
              {[1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-colors ${
                    validation.score >= idx
                      ? validation.score === 5
                        ? 'bg-emerald-500'
                        : validation.score >= 3
                        ? 'bg-accent'
                        : 'bg-amber-500'
                      : 'bg-background border border-border'
                  }`}
                />
              ))}
            </div>

            {/* Real-time Checklist */}
            <div className="rounded-xl border border-border bg-background/80 p-3.5 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">
                Password Strength Requirements ({password.length} chars)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {checklist.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 text-[13px] leading-snug">
                    {c.ok ? (
                      <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : (
                      <X className="h-4 w-4 text-text-muted shrink-0" />
                    )}
                    <span className={c.ok ? 'text-ink font-semibold' : 'text-text-secondary'}>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>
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

          <div className="rounded-xl border border-border bg-background/70 p-3.5 text-[13px] text-text-secondary space-y-1">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Shield className="h-4 w-4 text-accent" />
              <span>Zero-Knowledge Cryptographic Invariant</span>
            </p>
            <p className="leading-relaxed">
              Your master password derives an Argon2id wrapping key inside a Web Worker to unlock your random 256-bit Vault Encryption Key locally.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-border">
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
              <span>Create & Encrypt Vault</span>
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
