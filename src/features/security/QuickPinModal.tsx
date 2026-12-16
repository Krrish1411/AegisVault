import * as React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { purgeLegacyQuickPin } from '@/security/crypto/deviceAuth';

export interface QuickPinModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPinChanged?: () => void;
}

export function QuickPinModal({ open, onOpenChange }: QuickPinModalProps) {
  React.useEffect(() => {
    if (open) {
      purgeLegacyQuickPin();
    }
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Web Quick PIN Disabled"
      description="Quick PIN key wrapping in browser localStorage has been disabled to protect against offline brute-force attacks."
    >
      <div className="space-y-4 pt-2">
        <div className="flex items-start gap-2.5 rounded-lg bg-accent/10 border border-accent/20 p-3 text-xs text-ink/85">
          <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Use your <strong>Master Password</strong> or <strong>OS Hardware Biometrics</strong> (Android Keystore) to unlock your vault securely. Any legacy Quick PIN record has been cleared from this browser.
          </p>
        </div>

        <div className="flex justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Understood
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
