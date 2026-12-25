import * as React from 'react';
import { Star, Copy, Check, KeyRound, User, Zap, CreditCard, FileText } from 'lucide-react';
import { getMonogram, type ExtensionLoginSummary, type OtherItemSummary } from './types';

interface VaultItemRowProps {
  item: ExtensionLoginSummary;
  selected?: boolean;
  isCurrentSite?: boolean;
  copiedKey: string | null;
  onSelect: (id: string) => void;
  onFill?: (id: string) => void;
  onCopyUser: (id: string) => void;
  onCopyPass: (id: string) => void;
  onCopyTotp: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
}

export function VaultItemRow({
  item,
  selected,
  isCurrentSite,
  copiedKey,
  onSelect,
  onFill,
  onCopyUser,
  onCopyPass,
  onCopyTotp,
}: VaultItemRowProps) {
  const tone = getMonogram(item.title);
  const userCopied = copiedKey === `u:${item.id}`;
  const passCopied = copiedKey === `p:${item.id}`;
  const totpCopied = copiedKey === `t:${item.id}`;

  return (
    <div
      className={`ext-item-row${selected ? ' selected' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`Open ${item.title}`}
      onClick={() => onSelect(item.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item.id);
        }
      }}
    >
      <div
        className="ext-monogram"
        style={{ background: tone.bg, color: tone.fg, borderColor: 'transparent' }}
        aria-hidden="true"
      >
        {tone.initials}
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span
            style={{
              fontWeight: 600,
              fontSize: 12.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {item.title}
          </span>
          {item.favorite && (
            <Star size={11} fill="var(--warning)" color="var(--warning)" aria-label="Favorite" style={{ flexShrink: 0 }} />
          )}
          {item.hasTotp && (
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                padding: '1px 5px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                color: 'var(--accent-hover)',
                flexShrink: 0,
              }}
            >
              2FA
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: 11.5,
            color: 'var(--muted)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {item.username || 'No username'}
        </div>
      </div>

      <div
        style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        {isCurrentSite && onFill ? (
          <button
            type="button"
            className="ext-btn ext-btn-primary"
            style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
            aria-label={`Fill ${item.title}`}
            onClick={() => onFill(item.id)}
          >
            <Zap size={12} aria-hidden="true" />
            Fill
          </button>
        ) : null}

        <button
          type="button"
          className="ext-icon-btn"
          style={{ width: 26, height: 26 }}
          title="Copy username"
          aria-label={`Copy username for ${item.title}`}
          onClick={() => onCopyUser(item.id)}
        >
          {userCopied ? <Check size={13} color="var(--success)" /> : <User size={13} />}
        </button>

        <button
          type="button"
          className="ext-icon-btn"
          style={{ width: 26, height: 26 }}
          title="Copy password"
          aria-label={`Copy password for ${item.title}`}
          onClick={() => onCopyPass(item.id)}
        >
          {passCopied ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
        </button>

        {item.hasTotp && (
          <button
            type="button"
            className="ext-icon-btn"
            style={{ width: 26, height: 26, color: totpCopied ? 'var(--success)' : 'var(--accent-hover)' }}
            title="Copy 2FA code"
            aria-label={`Copy 2FA code for ${item.title}`}
            onClick={() => onCopyTotp(item.id)}
          >
            {totpCopied ? <Check size={13} /> : <KeyRound size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}

interface OtherItemRowProps {
  item: OtherItemSummary;
  selected?: boolean;
  onSelect: (id: string) => void;
}

export function OtherItemRow({ item, selected, onSelect }: OtherItemRowProps) {
  const isCard = item.type === 'credit_card' || item.type === 'debit_card';
  return (
    <div
      className={`ext-item-row${selected ? ' selected' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`Open ${item.title}`}
      onClick={() => onSelect(item.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item.id);
        }
      }}
    >
      <div
        className="ext-monogram"
        style={{
          background: isCard ? 'var(--warning-soft)' : 'var(--accent-soft)',
          color: isCard ? 'var(--warning)' : 'var(--accent-hover)',
          borderColor: 'transparent',
        }}
        aria-hidden="true"
      >
        {isCard ? <CreditCard size={15} /> : <FileText size={15} />}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: 12.5,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {item.title}
        </div>
        <div
          className="mono"
          style={{
            fontSize: 11,
            color: 'var(--muted)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {item.subtitle}
        </div>
      </div>
    </div>
  );
}
