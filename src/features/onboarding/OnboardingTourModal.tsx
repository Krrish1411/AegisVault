import * as React from 'react';
import {
  Shield,
  Building2,
  Download,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';

export interface OnboardingTourModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDemoMode?: boolean;
}

const TOUR_STEPS = [
  {
    step: 1,
    badge: 'Unified Vault',
    icon: Shield,
    title: 'Passwords, Cards & Indian Banking in One Place',
    description:
      'Store website logins with live 2FA codes, Credit/Debit cards, PAN/Aadhaar, Crypto seeds, and complete Bank Accounts (IFSC, UPI, MPIN, NetBanking) encrypted locally with XChaCha20-Poly1305.',
    tips: [
      'Use + Add Item from the Dashboard for any record type.',
      'Enable 2FA (TOTP) right inside your login popups for live 30s authenticator codes.',
    ],
  },
  {
    step: 2,
    badge: 'Smart Linking & Order',
    icon: Building2,
    title: 'Link Bank Accounts, Filter Health & Reorder Anything',
    description:
      'Connect NetBanking logins, Debit Cards, UPI handles, and ATM PINs directly to your Bank Account — and organize Passwords, Cards, Banking, and Wallets in your own Custom Order.',
    tips: [
      'Open any Bank Account to create linked logins, cards, or PINs in 1 click.',
      'In Security Center, click a single issue chip (like Missing 2FA) to focus only on that fix.',
    ],
  },
  {
    step: 3,
    badge: '100% Portable',
    icon: Download,
    title: 'Encrypted Backups, CSV Export & Custom Readability',
    description:
      'Your vault stays strictly offline on your device. Export standalone .aegisvault encrypted backups (or password-confirmed CSVs) anytime, and tune your accent color with WCAG auto-contrast.',
    tips: [
      'Never lose your 24-word BIP-39 Recovery Phrase.',
      'Reopen this 3-step tour or the Developer Notice anytime inside Settings.',
    ],
  },
] as const;

export function OnboardingTourModal({
  open,
  onOpenChange,
  isDemoMode = false,
}: OnboardingTourModalProps) {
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
      title={isDemoMode ? 'Welcome to Demo Vault Tour' : 'Welcome to AegisVault'}
      description={`Step ${current.step} of ${TOUR_STEPS.length} — Quick overview to help you get the most out of your offline vault.`}
      size="lg"
    >
      <div className="space-y-5 pt-1">
        {/* Step Progress Dots */}
        <div className="grid grid-cols-3 gap-2">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`h-2 rounded-full transition-colors cursor-pointer ${
                idx <= stepIndex ? 'bg-accent' : 'bg-background border border-border'
              }`}
              aria-label={`Go to step ${s.step}`}
            />
          ))}
        </div>

        {/* Active Step Card */}
        <div className="rounded-xl border border-border bg-background/80 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center shrink-0">
                <IconComp className="h-5 w-5" />
              </div>
              <div>
                <Badge variant="accent" className="font-mono text-xs mb-1">
                  Step {current.step} · {current.badge}
                </Badge>
                <h3 className="text-base sm:text-lg font-display font-bold text-ink">
                  {current.title}
                </h3>
              </div>
            </div>
          </div>

          <p className="text-sm text-text-secondary leading-relaxed">
            {current.description}
          </p>

          <ul className="space-y-2 pt-1 border-t border-border">
            {current.tips.map((tip) => (
              <li
                key={tip}
                className="flex items-start gap-2.5 text-[13px] text-ink"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Skip Tour
          </Button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="gap-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </Button>
            )}
            {isLast ? (
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Start Using Vault</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="gap-1.5"
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
