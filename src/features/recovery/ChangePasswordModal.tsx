import * as React from 'react';
import { Lock, KeyRound, Check, X } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { appVaultService } from '@/application/services/AppVaultService';
import { validateMasterPassword } from '@/security/crypto/passwordPolicy';
import { useUiStore } from '@/state/uiStore';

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

  React.useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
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
      await appVaultService.changeMasterPassword(newPassword, currentPassword);

      addToast({
        title: 'Master Password Updated',
        description: 'Your Vault Encryption Key has been re-wrapped with your new password.',
        variant: 'success',
      });

      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setIsChanging(false);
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
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Change Master Password"
      description="Verify your current password and choose a strong new Master Password to re-wrap your Vault Encryption Key."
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
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="new-master-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-accent" />
              <span>New Master Password</span>
            </label>
            <span className="text-[13px] font-mono font-semibold text-accent tabular-nums">
              {validation.score}/5 criteria ({newPassword.length} chars)
            </span>
          </div>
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

          <div className="rounded-xl border border-border bg-background/80 p-3.5 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">
              Password Strength Requirements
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
  );
}
