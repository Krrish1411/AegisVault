import * as React from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
const StepUpAuthModal = React.lazy(() =>
  import('@/features/security/StepUpAuthModal').then((m) => ({
    default: m.StepUpAuthModal,
  }))
);
import { RecoverySetupModal } from './RecoverySetupModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { isRecoveryCheckPending } from '@/lib/platform/recoveryReminder';
import { useSessionStore } from '@/state/sessionStore';

export function RecoveryReminderBanner() {
  const isDemoMode = useSessionStore((s) => s.isDemoMode);
  const [pending, setPending] = React.useState(isRecoveryCheckPending);
  const [showStepUp, setShowStepUp] = React.useState(false);
  const [phrase, setPhrase] = React.useState('');

  if (isDemoMode || (!pending && !phrase)) return null;

  const closeWords = () => {
    setPhrase('');
    setPending(isRecoveryCheckPending());
  };

  return (
    <>
      <section
        aria-label="Recovery words reminder"
        className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-ink">Your recovery words aren&apos;t checked yet</p>
            <p className="text-[13px] leading-relaxed text-text-secondary">
              They are the only way back in if you forget your master password. Nobody can reset it for you.
            </p>
          </div>
        </div>
        <Button type="button" onClick={() => setShowStepUp(true)} className="min-h-[44px] shrink-0 text-[13px]">
          Get new recovery words
        </Button>
      </section>

      {showStepUp && (
        <React.Suspense fallback={null}>
          <StepUpAuthModal
            open={showStepUp}
            onOpenChange={setShowStepUp}
            actionLabel="making new recovery words"
            onVerified={async () => {
              setPhrase(await appVaultService.createNewRecoveryPhrase());
            }}
          />
        </React.Suspense>
      )}
      <RecoverySetupModal
        open={phrase.length > 0}
        onOpenChange={(open) => {
          if (!open) closeWords();
        }}
        recoveryPhrase={phrase}
        onConfirmed={closeWords}
      />
    </>
  );
}
