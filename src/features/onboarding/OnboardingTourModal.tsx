import * as React from 'react';
import { Shield, Building2, KeyRound, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';

export interface OnboardingTourModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDemoMode?: boolean;
}

const TOUR_STEPS = [
  {
    icon: Shield,
    badge: 'Step 1 of 3 · 100% Offline Vault',
    title: 'Encrypted Locally on Your Device',
    description:
      'Every password, card, and document is encrypted with Argon2id + XChaCha20-Poly1305 before touching local storage. Zero cloud servers.',
  },
  {
    icon: Building2,
    badge: 'Step 2 of 3 · Bank Hub, 2FA & 29 Templates',
    title: 'Link Everything Under One Bank Account',
    description:
      'Attach NetBanking, Cards, UPI & ATM PINs directly under each Bank Account, and generate live 6-digit TOTP 2FA codes.',
  },
  {
    icon: KeyRound,
    badge: 'Step 3 of 3 · 24-Word Key & Auto-Backups',
    title: 'Stay Unbreakable Offline',
    description:
      'Keep your 24-word recovery phrase safe and enable Auto Encrypted Backups in Settings so you never lose access.',
  },
] as const;

export function OnboardingTourModal({ open, onOpenChange, isDemoMode = false }: OnboardingTourModalProps) {
  const [stepIndex, setStepIndex] = React.useState(0);

  React.useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  const current = TOUR_STEPS[stepIndex]!;
  const IconComp = current.icon;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isDemoMode ? 'Quick Demo Tour (15s)' : 'Welcome to AegisVault'}
      description={current.badge}
      size="md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-2xl border border-accent/25 bg-accent/5 p-5 flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-accent/15 text-accent border border-accent/30 flex items-center justify-center shrink-0">
            <IconComp className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-base font-bold text-ink">{current.title}</h3>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">{current.description}</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? 'w-6 bg-accent' : 'w-2 bg-border'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStepIndex((i) => i - 1)}>
                Back
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                if (isLast) onOpenChange(false);
                else setStepIndex((i) => i + 1);
              }}
              className="gap-1.5"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Get Started</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
