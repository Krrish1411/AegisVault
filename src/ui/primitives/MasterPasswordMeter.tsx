import { Check, X } from 'lucide-react';
import type { PasswordValidationResult } from '@/security/crypto/passwordPolicy';

const LABELS = {
  too_weak: 'Too easy to guess',
  fair: 'Good enough',
  strong: 'Strong',
  very_strong: 'Very strong',
} as const;

const BAR_COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'] as const;

export interface MasterPasswordMeterProps {
  readonly validation: PasswordValidationResult;
  readonly isEmpty: boolean;
}

export function MasterPasswordMeter({ validation, isEmpty }: MasterPasswordMeterProps) {
  const { requirements, score, strength } = validation;
  const checks = [
    { label: 'At least 12 characters', ok: requirements.minLength },
    { label: 'Not a common password', ok: requirements.notCommon },
    { label: 'Hard to guess: five random words work well', ok: requirements.strongEnough },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-1.5 rounded-full transition-colors motion-reduce:transition-none ${
                score >= step ? BAR_COLORS[score] : 'border border-border bg-background'
              }`}
            />
          ))}
        </div>
        <span role="status" className="shrink-0 text-xs font-semibold text-ink">
          {isEmpty ? 'Not set yet' : LABELS[strength]}
        </span>
      </div>
      <ul className="space-y-1">
        {checks.map((c) => (
          <li key={c.label} className="flex items-center gap-2 text-[13px] leading-snug">
            {c.ok ? (
              <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <X className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            )}
            <span className={c.ok ? 'text-ink' : 'text-text-secondary'}>
              {c.label}
              <span className="sr-only">{c.ok ? ', done' : ', not yet'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
