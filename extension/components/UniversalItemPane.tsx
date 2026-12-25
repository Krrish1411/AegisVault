import * as React from 'react';
import {
  ArrowLeft,
  Star,
  Pencil,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Zap,
  ChevronDown,
  Landmark,
  ShieldCheck,
  FileText,
  Terminal,
  CreditCard,
} from 'lucide-react';
import {
  getMonogram,
  ITEM_TYPE_LABELS,
  maskAadhaarNumber,
  toOpenableUrl,
  type FullItemRecord,
} from './types';
import { CopyChipButton, HoldToDeleteButton } from './motion';
import { VisualPaymentCard } from './VisualPaymentCard';

interface UniversalItemPaneProps {
  itemId: string;
  isCurrentSite?: boolean;
  showBack?: boolean;
  startInEdit?: boolean;
  onBack?: () => void;
  onFill?: (id: string) => void;
  onEdit: (item: FullItemRecord) => void;
  onChanged: () => void;
  onDeleted: () => void;
}

export function UniversalItemPane({
  itemId,
  isCurrentSite,
  showBack,
  startInEdit,
  onBack,
  onFill,
  onEdit,
  onChanged,
  onDeleted,
}: UniversalItemPaneProps) {
  const [item, setItem] = React.useState<FullItemRecord | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [totp, setTotp] = React.useState<{ code: string; secondsRemaining: number } | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    setHistoryOpen(false);
    const res = (await browser.runtime.sendMessage({
      type: 'GET_FULL_ITEM',
      id: itemId,
    })) as { ok: boolean; error?: string; item?: FullItemRecord };
    setLoading(false);
    if (!res.ok || !res.item) {
      setError(res.error ?? 'Could not load item.');
      setItem(null);
      return;
    }
    setItem(res.item);
    if (startInEdit) {
      onEdit(res.item);
    }
  }, [itemId, startInEdit, onEdit]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const totpSecret = React.useMemo(() => {
    if (!item) return '';
    const p = item.payload;
    if (typeof p.totpSecret === 'string' && p.totpSecret.trim()) return p.totpSecret.trim();
    if (item.type === 'totp' && typeof p.secret === 'string' && p.secret.trim()) return p.secret.trim();
    return '';
  }, [item]);

  React.useEffect(() => {
    if (!totpSecret || !item) {
      setTotp(null);
      return;
    }
    let cancelled = false;
    const tick = async () => {
      const res = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id: item.id })) as {
        ok: boolean;
        code?: string;
        secondsRemaining?: number;
      };
      if (!cancelled && res.ok && res.code) {
        setTotp({ code: res.code, secondsRemaining: res.secondsRemaining ?? 30 });
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [item, totpSecret]);

  const handleToggleFavorite = async () => {
    if (!item) return;
    const res = (await browser.runtime.sendMessage({
      type: 'TOGGLE_FAVORITE',
      id: item.id,
    })) as { ok: boolean; favorite?: boolean };
    if (res.ok) {
      setItem({ ...item, favorite: Boolean(res.favorite) });
      onChanged();
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    const res = (await browser.runtime.sendMessage({
      type: 'DELETE_LOGIN',
      id: item.id,
    })) as { ok: boolean; error?: string };
    if (!res.ok) {
      setError(res.error ?? 'Failed to delete item.');
      return;
    }
    onDeleted();
  };

  if (loading) {
    return <div style={{ padding: 20, color: 'var(--muted)', fontSize: 12.5 }}>Loading…</div>;
  }

  if (error || !item) {
    return (
      <div style={{ padding: 16 }}>
        {showBack && onBack && (
          <button type="button" className="ext-btn ext-btn-ghost" onClick={onBack} style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> Back
          </button>
        )}
        <div className="ext-alert ext-alert-error">{error || 'Item not found.'}</div>
      </div>
    );
  }

  const p = item.payload;
  const s = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : '');
  const urls = Array.isArray(p.urls) ? (p.urls as string[]) : [];
  const openUrl = toOpenableUrl(urls[0]);
  const tone = getMonogram(item.title);
  const label = ITEM_TYPE_LABELS[item.type] ?? item.type;

  const CategoryIcon =
    item.category === 'banking'
      ? Landmark
      : item.category === 'cards'
        ? CreditCard
        : item.category === 'identity'
          ? ShieldCheck
          : item.category === 'notes'
            ? FileText
            : item.category === 'developer'
              ? Terminal
              : null;

  return (
    <div className="panel-enter" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {showBack && onBack && (
            <button type="button" className="ext-icon-btn" onClick={onBack} aria-label="Back to list">
              <ArrowLeft size={16} />
            </button>
          )}
          <div
            className="ext-monogram"
            style={{ width: 40, height: 40, background: tone.bg, color: tone.fg, borderColor: 'transparent' }}
            aria-hidden="true"
          >
            {CategoryIcon ? <CategoryIcon size={18} /> : tone.initials}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.title}
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>{label}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="ext-icon-btn"
            aria-label={item.favorite ? 'Remove favorite' : 'Add favorite'}
            onClick={() => void handleToggleFavorite()}
          >
            <span key={item.favorite ? 'fav' : 'unfav'} className="icon-swap">
              <Star
                size={15}
                fill={item.favorite ? 'var(--warning)' : 'none'}
                color={item.favorite ? 'var(--warning)' : 'var(--muted)'}
              />
            </span>
          </button>
          <button
            type="button"
            className="ext-btn tactile-btn"
            style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
            onClick={() => onEdit(item)}
          >
            <Pencil size={12} /> Edit
          </button>
        </div>
      </div>

      {/* Quick Autofill Action */}
      {isCurrentSite && onFill && (item.category === 'passwords' || item.type === 'bank_login') && (
        <button
          type="button"
          className="ext-btn ext-btn-primary tactile-btn"
          style={{ width: '100%', minHeight: 38 }}
          onClick={() => onFill(item.id)}
        >
          <Zap size={14} /> Fill on Current Site
        </button>
      )}

      {/* Visual Card for Credit/Debit Cards */}
      {item.category === 'cards' && (
        <VisualPaymentCard
          title={item.title}
          cardNumber={s('cardNumber')}
          cardholderName={s('cardholderName')}
          expiryMonth={s('expiryMonth')}
          expiryYear={s('expiryYear')}
          cvv={s('cvv')}
          pin={s('pin')}
          isDebit={item.type === 'debit_card'}
        />
      )}

      {/* Passwords / Logins / Email / App */}
      {item.category === 'passwords' && (
        <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SecretField label="Username / Email" value={s('username')} />
          <SecretField label="Password" value={s('password')} secret mono />

          {totp && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 11px',
                borderRadius: 10,
                background: 'var(--accent-soft)',
                border: '1px solid color-mix(in srgb, var(--accent) 30%, var(--border))',
              }}
            >
              <div>
                <div className="ext-label" style={{ marginBottom: 2, color: 'var(--accent-hover)' }}>
                  <KeyRound size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  One-Time Code (2FA)
                </div>
                <div className="mono" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '0.12em' }}>
                  {totp.code.slice(0, 3)} {totp.code.slice(3)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="tabular-nums"
                  style={{ fontSize: 11.5, fontWeight: 700, color: totp.secondsRemaining <= 7 ? 'var(--warning)' : 'var(--muted)' }}
                >
                  {totp.secondsRemaining}s
                </span>
                <CopyChipButton value={totp.code} label="Copy" secret />
              </div>
            </div>
          )}

          {urls.length > 0 && (
            <div>
              <div className="ext-label">Website</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12.5, color: 'var(--accent-hover)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {urls[0]}
                </span>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <CopyChipButton value={urls[0]!} label="Copy URL" compact />
                  {openUrl && (
                    <a
                      href={openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ext-icon-btn"
                      style={{ width: 26, height: 26 }}
                      aria-label="Open website"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Banking & UPI */}
      {item.category === 'banking' && (
        <>
          <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-hover)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Account Details
            </div>
            {s('bankName') && <SecretField label="Bank Name" value={s('bankName')} />}
            {s('accountHolderName') && <SecretField label="Account Holder" value={s('accountHolderName')} />}
            {s('accountNumber') && <SecretField label="Account Number" value={s('accountNumber')} secret mono />}
            {s('ifscCode') && <SecretField label="IFSC Code" value={s('ifscCode')} mono />}
            {s('iban') && <SecretField label="IBAN" value={s('iban')} mono />}
            {s('swiftBic') && <SecretField label="SWIFT / BIC" value={s('swiftBic')} mono />}
            {s('branchName') && <SecretField label="Branch" value={s('branchName')} />}
            {s('customerId') && <SecretField label="Customer ID" value={s('customerId')} mono />}
            {s('upiId') && <SecretField label="UPI ID" value={s('upiId')} mono />}
          </div>
          {(s('username') || s('password') || s('profilePassword') || s('transactionPassword') || s('mpin') || s('pin') || s('upiPin')) && (
            <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-hover)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                NetBanking & PINs
              </div>
              {s('username') && <SecretField label="NetBanking User ID" value={s('username')} />}
              {s('password') && <SecretField label="Login Password" value={s('password')} secret mono />}
              {s('profilePassword') && <SecretField label="Profile Password" value={s('profilePassword')} secret mono />}
              {s('transactionPassword') && <SecretField label="Transaction Password" value={s('transactionPassword')} secret mono />}
              {s('mpin') && <SecretField label="MPIN" value={s('mpin')} secret mono />}
              {s('upiPin') && <SecretField label="UPI PIN" value={s('upiPin')} secret mono />}
              {s('pin') && <SecretField label="ATM PIN" value={s('pin')} secret mono />}
            </div>
          )}
        </>
      )}

      {/* Cards extra metadata */}
      {item.category === 'cards' && (s('billingAddress') || s('linkedBankAccountTitle')) && (
        <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {s('linkedBankAccountTitle') && <SecretField label="Linked Bank" value={s('linkedBankAccountTitle')} />}
          {s('billingAddress') && <SecretField label="Billing Address" value={s('billingAddress')} />}
        </div>
      )}

      {/* Identity & Gov Docs */}
      {item.category === 'identity' && (
        <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 11 }}>
          {Object.entries(p)
            .filter(([k, v]) => k !== 'notes' && typeof v === 'string' && v.trim().length > 0)
            .map(([k, v]) => {
              const rawVal = v as string;
              const isAadhaar = k.toLowerCase().includes('aadhaar');
              const isSecretField =
                isAadhaar || /number|ssn|tax|policy|license|passport|pan/i.test(k);
              const friendly = k
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, (c) => c.toUpperCase());
              return (
                <SecretField
                  key={k}
                  label={friendly}
                  value={isAadhaar ? maskAadhaarNumber(rawVal) : rawVal}
                  rawCopyValue={rawVal}
                  secret={isSecretField}
                  mono={isSecretField}
                />
              );
            })}
        </div>
      )}

      {/* Secure Notes */}
      {item.category === 'notes' && (
        <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="ext-label" style={{ marginBottom: 0 }}>Note Content</span>
            <CopyChipButton value={s('content') || s('note') || s('notes')} label="Copy Note" secret />
          </div>
          <div style={{ fontSize: 12.5, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
            {s('content') || s('note') || s('notes') || 'Empty note'}
          </div>
        </div>
      )}

      {/* Developer / Crypto / API / SSH / Wallet */}
      {item.category === 'developer' && (
        <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 11 }}>
          {Object.entries(p)
            .filter(([k, v]) => k !== 'notes' && typeof v === 'string' && v.trim().length > 0)
            .map(([k, v]) => {
              const rawVal = v as string;
              const isSecret = /key|secret|seed|phrase|passphrase|token/i.test(k);
              const friendly = k
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, (c) => c.toUpperCase());
              return <SecretField key={k} label={friendly} value={rawVal} secret={isSecret} mono />;
            })}
        </div>
      )}

      {/* Notes (for non-note types) */}
      {item.category !== 'notes' && s('notes') && (
        <div className="vault-panel" style={{ padding: 14 }}>
          <div className="ext-label">Notes</div>
          <div style={{ fontSize: 12.5, whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{s('notes')}</div>
        </div>
      )}

      {/* Password History Accordion */}
      {item.passwordHistory && item.passwordHistory.length > 0 && (
        <div className="vault-panel" style={{ padding: 12 }}>
          <button
            type="button"
            className="ext-btn ext-btn-ghost"
            style={{ width: '100%', justifyContent: 'space-between', minHeight: 28, padding: '2px 4px' }}
            onClick={() => setHistoryOpen((v) => !v)}
          >
            <span style={{ fontSize: 12, fontWeight: 700 }}>
              Password History ({item.passwordHistory.length})
            </span>
            <ChevronDown
              size={14}
              style={{
                transform: historyOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 180ms ease',
              }}
            />
          </button>
          <div className={`ext-accordion${historyOpen ? ' open' : ''}`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: historyOpen ? 8 : 0 }}>
              {item.passwordHistory.map((h) => (
                <div
                  key={h.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 8,
                    background: 'var(--surface-elevated)',
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {new Date(h.archivedAt).toLocaleDateString()}
                  </span>
                  <CopyChipButton value={h.password} label="Copy Old" secret />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer Metadata + Hold-to-Delete */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 }}>
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>
          Updated {new Date(item.updatedAt).toLocaleDateString()}
        </span>
        <HoldToDeleteButton onConfirm={() => void handleDelete()} label="Hold to Delete" />
      </div>
    </div>
  );
}

function SecretField({
  label,
  value,
  rawCopyValue,
  secret = false,
  mono = false,
}: {
  label: string;
  value: string;
  rawCopyValue?: string;
  secret?: boolean;
  mono?: boolean;
}) {
  const [revealed, setRevealed] = React.useState(!secret);
  const copyVal = rawCopyValue ?? value;

  return (
    <div>
      <div className="ext-label">{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          className={mono ? 'mono' : undefined}
          style={{ fontSize: 13, wordBreak: 'break-all', minWidth: 0, flex: 1 }}
        >
          {value ? (revealed ? value : '••••••••••••') : '—'}
        </span>
        {value && (
          <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
            {secret && (
              <button
                type="button"
                className="ext-icon-btn"
                style={{ width: 26, height: 26 }}
                aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
                onClick={() => setRevealed((v) => !v)}
              >
                <span key={revealed ? 'on' : 'off'} className="icon-swap">
                  {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                </span>
              </button>
            )}
            <CopyChipButton value={copyVal} label={`Copy ${label}`} secret={secret} compact />
          </div>
        )}
      </div>
    </div>
  );
}
