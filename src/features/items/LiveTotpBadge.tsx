import * as React from 'react';
import { Copy, Check } from 'lucide-react';
import { generateTotp } from '@/domain/totp/totpEngine';

export interface LiveTotpBadgeProps {
  secret: string;
  onCopy?: (code: string) => void;
}

export const LiveTotpBadge = React.memo(function LiveTotpBadge({
  secret,
  onCopy,
}: LiveTotpBadgeProps) {
  const [totp, setTotp] = React.useState<{ code: string; remainingSeconds: number } | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotp(secret);
        if (active) {
          setTotp({ code: res.code, remainingSeconds: res.secondsRemaining });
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

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCopy?.(totp.code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-2 py-1 text-xs font-mono font-bold text-accent hover:bg-accent/20 transition-colors tabular-nums cursor-pointer"
      title="Copy live 2FA code"
    >
      <span>{totp.code.slice(0, 3)} {totp.code.slice(3)}</span>
      <span className="text-[10px] text-text-secondary font-normal">{totp.remainingSeconds}s</span>
      {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
    </button>
  );
});
