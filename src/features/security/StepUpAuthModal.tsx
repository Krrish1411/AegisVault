import * as React from 'react';
import { ShieldAlert, Lock } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { appVaultService } from '@/application/services/AppVaultService';

export interface StepUpAuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionLabel?: string;
  onVerified: () => void | Promise<void>;
}

export function StepUpAuthModal({
  open,
  onOpenChange,
  actionLabel = 'this sensitive action',
  onVerified,
}: StepUpAuthModalProps) {
  const [masterPassword, setMasterPassword] = React.useState('');
  const [isVerifying, setIsVerifying] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (open) {
      setMasterPassword('');
      setError(undefined);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterPassword) {
      setError('Please enter your Master Password to continue.');
      return;
    }

    setIsVerifying(true);
    setError(undefined);
    try {
      const valid = await appVaultService.verifyMasterPassword(masterPassword);
      if (!valid) {
        setError('Incorrect Master Password. Verification failed.');
        return;
      }
      setMasterPassword('');
      onOpenChange(false);
      await onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Confirm Master Password"
      description={`Re-enter your Master Password to authorize ${actionLabel}.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-[13px] text-ink">
          <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Step-up authentication is required before exporting secrets, revealing recovery phrases, or rotating master credentials.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="stepup-master-password" className="text-[13px] font-semibold text-ink">
            Master Password
          </label>
          <SecretInput
            id="stepup-master-password"
            placeholder="Enter your Master Password…"
            value={masterPassword}
            onChange={(e) => {
              setMasterPassword(e.target.value);
              if (error) setError(undefined);
            }}
            autoFocus
            disabled={isVerifying}
          />
          {error && <p className="text-[13px] text-danger font-medium" role="alert">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isVerifying}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isVerifying} className="gap-1.5">
            <Lock className="h-4 w-4" />
            <span>Verify &amp; Continue</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
