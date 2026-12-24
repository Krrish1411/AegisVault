import * as React from 'react';
import { Lock, KeyRound, Check } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { MasterPasswordMeter } from '@/ui/primitives/MasterPasswordMeter';
import { appVaultService } from '@/application/services/AppVaultService';
import { validateMasterPassword } from '@/security/crypto/passwordPolicy';
import { useUiStore } from '@/state/uiStore';
import { RecoverySetupModal } from './RecoverySetupModal';

export interface ChangePasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChangePasswordModal({ open, onOpenChange }: ChangePasswordModalProps) {
  const addToast = useUiStore((state) => state.addToast);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [isChanging, setIsChanging] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [replaceKey, setReplaceKey] = React.useState(false);
  const [newRecoveryPhrase, setNewRecoveryPhrase] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setReplaceKey(false);
      setError(undefined);
    }
  }, [open]);

  const validation = validateMasterPassword(newPassword);

  const handleChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setError('Please enter your current master password');
      return;
    }

    if (!validation.isValid) {
      setError(validation.errors[0] || 'New master password does not meet security requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    setIsChanging(true);
    setError(undefined);

    try {
      if (replaceKey) {
        const { recoveryPhrase } = await appVaultService.changeMasterPasswordAndVaultKey(
          newPassword,
          currentPassword
        );
        setNewRecoveryPhrase(recoveryPhrase);
      } else {
        await appVaultService.changeMasterPassword(newPassword, currentPassword);
      }

      addToast({
        title: 'Master password changed',
        description: replaceKey
          ? 'Your old recovery words no longer work. Write down the new ones, then delete old backups.'
          : 'Use the new password from now on. Your recovery words stay the same.',
        variant: 'success',
      });

      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Change Master Password"
      description="Enter your current password, then choose a new one."
    >
      <form onSubmit={handleChange} className="space-y-4 pt-2">
        <div className="space-y-1.5">
          <label htmlFor="current-master-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-accent" />
            <span>Current Master Password</span>
          </label>
          <SecretInput
            id="current-master-password"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (error) setError(undefined);
            }}
            placeholder="Verify current master password…"
            disabled={isChanging}
            allowCopy={false}
            autoFocus
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="new-master-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-accent" />
            <span>New Master Password</span>
          </label>
          <SecretInput
            id="new-master-password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (error) setError(undefined);
            }}
            placeholder="Enter strong new master password…"
            disabled={isChanging}
            allowCopy={false}
          />

          <MasterPasswordMeter validation={validation} isEmpty={newPassword.length === 0} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm-new-master-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-accent" />
            <span>Confirm New Password</span>
          </label>
          <SecretInput
            id="confirm-new-master-password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError(undefined);
            }}
            placeholder="Re-enter new master password…"
            disabled={isChanging}
            allowCopy={false}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-background/70 p-3.5">
          <input
            type="checkbox"
            checked={replaceKey}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReplaceKey(e.target.checked)}
            disabled={isChanging}
            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span className="space-y-0.5 text-[13px] leading-relaxed">
            <span className="block font-semibold text-ink">Someone may know my old password</span>
            <span className="block text-text-secondary">
              Also makes a new vault key and new recovery words. Backups you made before still open with the old
              password, so delete them afterwards.
            </span>
          </span>
        </label>

        {error && <p className="text-[13px] font-medium text-danger" role="alert">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isChanging}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            size="sm"
            isLoading={isChanging}
            disabled={isChanging || !currentPassword || !newPassword}
            className="gap-1.5 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Update Password</span>
          </Button>
        </div>
      </form>
    </Dialog>
    <RecoverySetupModal
      open={newRecoveryPhrase.length > 0}
      onOpenChange={(next) => {
        if (!next) setNewRecoveryPhrase('');
      }}
      recoveryPhrase={newRecoveryPhrase}
      onConfirmed={() => setNewRecoveryPhrase('')}
    />
    </>
  );
}
