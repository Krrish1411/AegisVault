import * as React from 'react';
import { Eye, EyeOff, CreditCard } from 'lucide-react';
import { detectSimpleCardBrand } from './types';
import { CopyChipButton } from './motion';

interface VisualPaymentCardProps {
  title: string;
  cardNumber?: string;
  cardholderName?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cvv?: string;
  pin?: string;
  isDebit?: boolean;
}

function formatCardGroups(raw: string, reveal: boolean): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '•••• •••• •••• ••••';
  if (!reveal) {
    const last4 = digits.slice(-4);
    return `•••• •••• •••• ${last4}`;
  }
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function VisualPaymentCard({
  title,
  cardNumber = '',
  cardholderName = '',
  expiryMonth = '',
  expiryYear = '',
  cvv = '',
  pin = '',
  isDebit = false,
}: VisualPaymentCardProps) {
  const [revealNumber, setRevealNumber] = React.useState(false);
  const [revealSecret, setRevealSecret] = React.useState(false);
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0 });
  const cardRef = React.useRef<HTMLDivElement>(null);

  const brand = detectSimpleCardBrand(cardNumber);
  const expiryStr =
    expiryMonth && expiryYear
      ? `${expiryMonth.padStart(2, '0')}/${expiryYear.slice(-2)}`
      : '—/—';

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ rx: -py * 8, ry: px * 10 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        ref={cardRef}
        className="hero-weave hero-sheen"
        onPointerMove={handleMove}
        onPointerLeave={resetTilt}
        style={{
          borderRadius: 16,
          padding: '18px 18px 16px',
          minHeight: 168,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 18px 36px rgba(0, 0, 0, 0.34)',
          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: tilt.rx === 0 && tilt.ry === 0 ? 'transform 260ms cubic-bezier(0.23, 1, 0.32, 1)' : 'none',
          willChange: 'transform',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <CreditCard size={16} aria-hidden="true" />
            <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.92 }}>
              {title || (isDebit ? 'Debit Card' : 'Credit Card')}
            </span>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.08em',
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.16)',
            }}
          >
            {brand}
          </span>
        </div>

        <div style={{ position: 'relative', zIndex: 1, margin: '14px 0' }}>
          <div
            className="mono"
            style={{
              fontSize: 17,
              fontWeight: 600,
              letterSpacing: '0.1em',
              textShadow: '0 1px 2px rgba(0,0,0,0.25)',
            }}
          >
            {formatCardGroups(cardNumber, revealNumber)}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, position: 'relative', zIndex: 1 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.72 }}>
              Cardholder
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {cardholderName || 'CARD HOLDER'}
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.72 }}>
              Expires
            </div>
            <div className="mono" style={{ fontSize: 12.5, fontWeight: 700 }}>
              {expiryStr}
            </div>
          </div>
          {cvv && (
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.72 }}>
                CVV
              </div>
              <div className="mono" style={{ fontSize: 12.5, fontWeight: 700 }}>
                {revealSecret ? cvv : '•••'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick-copy strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button
          type="button"
          className="ext-btn tactile-btn"
          style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
          onClick={() => setRevealNumber((v) => !v)}
        >
          {revealNumber ? <EyeOff size={12} /> : <Eye size={12} />}
          {revealNumber ? 'Hide Number' : 'Reveal Number'}
        </button>
        {cardNumber && <CopyChipButton value={cardNumber.replace(/\s+/g, '')} label="Copy Number" secret />}
        {expiryMonth && expiryYear && <CopyChipButton value={expiryStr} label="Copy Expiry" />}
        {cvv && (
          <>
            <button
              type="button"
              className="ext-btn tactile-btn"
              style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
              onClick={() => setRevealSecret((v) => !v)}
            >
              {revealSecret ? <EyeOff size={12} /> : <Eye size={12} />}
              {revealSecret ? 'Hide CVV' : 'Show CVV'}
            </button>
            <CopyChipButton value={cvv} label="Copy CVV" secret />
          </>
        )}
        {pin && <CopyChipButton value={pin} label="Copy PIN" secret />}
      </div>
    </div>
  );
}
