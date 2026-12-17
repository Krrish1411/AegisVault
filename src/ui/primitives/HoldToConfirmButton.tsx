import * as React from 'react';
import { cn } from '@/lib/utils';

export interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  disabled?: boolean;
  className?: string;
}

export function HoldToConfirmButton({
  onConfirm,
  label,
  holdingLabel = 'Keep holding…',
  durationMs = 1200,
  disabled = false,
  className,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHold = React.useCallback(() => {
    setHolding(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startHold = React.useCallback(() => {
    if (disabled || holding) return;
    setHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(15);
      }
      onConfirm();
    }, durationMs);
  }, [disabled, holding, durationMs, onConfirm]);

  React.useEffect(() => cancelHold, [cancelHold]);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          cancelHold();
        }
      }}
      className={cn(
        'relative overflow-hidden inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-white bg-danger hover:bg-danger/90 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer transition-colors',
        className
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-black/25 origin-left transition-transform ease-linear"
        style={{
          transform: holding ? 'scaleX(1)' : 'scaleX(0)',
          transitionDuration: holding ? `${durationMs}ms` : '120ms',
        }}
      />
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
    </button>
  );
}
