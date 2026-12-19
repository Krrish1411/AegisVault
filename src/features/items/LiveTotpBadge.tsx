import * as React from 'react';
import { Copy, Check, ShieldCheck } from 'lucide-react';
import { generateTotp } from '@/domain/totp/totpEngine';
import { cn } from '@/lib/utils';

function CrossfadeIcon({
  active,
  iconA,
  iconB,
}: {
  active: boolean;
  iconA: React.ReactNode;
  iconB: React.ReactNode;
}) {
  return (
    <span className="relative inline-flex items-center justify-center">
      <span className={cn('transition-opacity duration-150', active ? 'opacity-0' : 'opacity-100')}>
        {iconA}
      </span>
      <span className={cn('absolute inset-0 flex items-center justify-center transition-opacity duration-150', active ? 'opacity-100' : 'opacity-0')}>
        {iconB}
      </span>
    </span>
  );
}

export interface LiveTotpBadgeProps {
  secret: string;
  onCopy?: (code: string) => void;
  variant?: 'compact' | 'hero';
}

export const LiveTotpBadge = React.memo(function LiveTotpBadge({
  secret,
  onCopy,
  variant = 'compact',
}: LiveTotpBadgeProps) {
  const [totp, setTotp] = React.useState<{ code: string; remainingSeconds: number; period: number } | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotp(secret);
        if (active) {
          setTotp({ code: res.code, remainingSeconds: res.secondsRemaining, period: res.period || 30 });
        }
      } catch {
        if (active) setTotp(null);
      }
    };
    void update();
    const timer = setInterval(() => void update(), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [secret]);

  if (!totp) return null;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopy?.(totp.code);
    navigator.vibrate?.(10);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const formattedCode = `${totp.code.slice(0, 3)} ${totp.code.slice(3)}`;
  const isCritical = totp.remainingSeconds <= 5;
  const isWarning = totp.remainingSeconds <= 10 && !isCritical;

  if (variant === 'hero') {
    const progress = Math.max(0, Math.min(1, totp.remainingSeconds / totp.period));
    const radius = 16;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);

    const toneClass = isCritical
      ? 'text-rose-500'
      : isWarning
        ? 'text-amber-500'
        : 'text-accent';

    const barToneClass = isCritical
      ? 'bg-rose-500'
      : isWarning
        ? 'bg-amber-500'
        : 'bg-accent';

    return (
      <div className="relative overflow-hidden rounded-2xl border border-accent/25 bg-accent/5 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-text-secondary">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              <span>Two-Factor Authenticator (TOTP)</span>
            </div>
            <div
              className={cn(
                'text-3xl sm:text-4xl font-mono font-extrabold tracking-[0.2em] tabular-nums select-all',
                isCritical ? 'text-rose-500' : isWarning ? 'text-amber-500' : 'text-ink'
              )}
            >
              {formattedCode}
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="relative h-10 w-10 shrink-0 flex items-center justify-center" title={`${totp.remainingSeconds}s remaining`}>
              <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                <circle
                  cx="20"
                  cy="20"
                  r={radius}
                  fill="none"
                  stroke="var(--color-line)"
                  strokeOpacity="0.4"
                  strokeWidth="3"
                />
                <circle
                  cx="20"
                  cy="20"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className={cn('transition-[stroke-dashoffset,stroke] duration-300 ease-linear', toneClass)}
                />
              </svg>
              <span className={cn('absolute text-[11px] font-mono font-bold tabular-nums', toneClass)}>
                {totp.remainingSeconds}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 min-h-[44px] text-xs font-semibold transition-colors cursor-pointer border',
                copied
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 anim-pulse-confirm'
                  : 'bg-accent text-accent-foreground border-accent hover:opacity-90'
              )}
              aria-label="Copy 2FA code"
            >
              <CrossfadeIcon
                active={copied}
                iconA={<Copy className="h-3.5 w-3.5" />}
                iconB={<Check className="h-3.5 w-3.5" />}
              />
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
        </div>

        <div
          className="absolute inset-x-0 bottom-0 h-1"
          style={{ backgroundColor: 'var(--color-line)', opacity: 0.35 }}
        >
          <div
            className={cn('h-full origin-left transition-[transform,background-color] duration-300 ease-linear', barToneClass)}
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-2 py-1 text-xs font-mono font-bold text-accent hover:bg-accent/20 transition-colors tabular-nums cursor-pointer"
      title="Copy live 2FA code"
    >
      <span>{formattedCode}</span>
      <span className="text-[10px] text-text-secondary font-normal">{totp.remainingSeconds}s</span>
      <CrossfadeIcon
        active={copied}
        iconA={<Copy className="h-3 w-3" />}
        iconB={<Check className="h-3 w-3 text-success" />}
      />
    </button>
  );
});
