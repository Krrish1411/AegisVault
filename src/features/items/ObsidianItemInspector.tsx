import * as React from 'react';
import {
  Star,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  Building2,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { BrandMonogram } from '@/ui/components/BrandMonogram';
import { cn } from '@/lib/utils';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { useUiStore } from '@/state/uiStore';
import { useSessionStore } from '@/state/sessionStore';
import type { VaultItemEnvelope, VaultItemType } from '@/domain/vault/types';

const SENSITIVE_FIELD_KEYS = new Set([
  'password',
  'netBankingPassword',
  'profilePassword',
  'transactionPassword',
  'mpin',
  'atmPin',
  'upiPin',
  'pin',
  'cvv',
  'cardNumber',
  'accountNumber',
  'aadhaarNumber',
  'panNumber',
  'passportNumber',
  'licenseNumber',
  'taxId',
  'totpSecret',
  'secret',
  'seedPhrase',
  'privateKey',
  'apiSecret',
]);

const SKIP_KEYS = new Set([
  'linkedBankAccountId',
  'linkedItemId',
  'mpinHistory',
  'passwordHistory',
  'attachments',
  'notes',
]);

function formatFieldLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export interface ObsidianItemInspectorProps {
  item: VaultItemEnvelope;
  badgeText?: string;
  allItems: VaultItemEnvelope[];
  onSelectItem?: (item: VaultItemEnvelope) => void;
  onToggleFavorite: (itemId: string) => void;
  onEdit: (item: VaultItemEnvelope) => void;
  onDelete: (item: VaultItemEnvelope) => void;
  onQuickAddLinked?: (subType: VaultItemType, bankAccountId: string) => void;
}

export function ObsidianItemInspector({
  item,
  badgeText,
  allItems,
  onSelectItem,
  onToggleFavorite,
  onEdit,
  onDelete,
  onQuickAddLinked,
}: ObsidianItemInspectorProps) {
  const addToast = useUiStore((s) => s.addToast);
  const clipboardClearSeconds = useSessionStore((s) => s.clipboardClearSeconds);
  const [revealedKeys, setRevealedKeys] = React.useState<Set<string>>(new Set());
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    setRevealedKeys(new Set());
    setCopiedKey(null);
  }, [item.id]);

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleCopy = async (label: string, value: string, key: string) => {
    await webClipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    addToast({
      title: `${label} copied`,
      description:
        clipboardClearSeconds > 0
          ? `Clipboard auto-clears in ${clipboardClearSeconds}s.`
          : 'Copied to clipboard.',
      variant: 'default',
    });
  };

  const payload = (item.payload ?? {}) as Record<string, unknown>;
  const fieldEntries = Object.entries(payload).filter(([key, val]) => {
    if (SKIP_KEYS.has(key)) return false;
    if (val === null || val === undefined || val === '') return false;
    if (typeof val === 'object') return false;
    return true;
  });

  const linkedSubRecords = React.useMemo(() => {
    const directBankId = payload.linkedBankAccountId as string | undefined;
    return allItems.filter((candidate) => {
      if (candidate.id === item.id || candidate.archived) return false;
      const cp = (candidate.payload ?? {}) as Record<string, unknown>;
      if (item.type === 'bank_account' && cp.linkedBankAccountId === item.id) return true;
      if (directBankId && candidate.id === directBankId) return true;
      return false;
    });
  }, [allItems, item.id, item.type, payload.linkedBankAccountId]);

  const notes = typeof payload.notes === 'string' ? payload.notes : '';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5">
      {/* Inspector Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4 min-w-0">
          <BrandMonogram
            title={item.title}
            badgeText={badgeText ?? item.type.slice(0, 2).toUpperCase()}
            size="lg"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-display font-bold text-ink truncate">
                {item.title}
              </h2>
              <Badge variant="accent" className="text-xs font-mono capitalize">
                {item.type.replace(/_/g, ' ')}
              </Badge>
            </div>
            <p className="text-[13px] text-text-secondary mt-0.5">
              Updated {new Date(item.updatedAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onToggleFavorite(item.id)}
            className="gap-1.5"
          >
            <Star
              className={cn(
                'h-4 w-4',
                item.favorite && 'fill-warning text-warning'
              )}
            />
            <span>{item.favorite ? 'Favorited' : 'Favorite'}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEdit(item)}
            className="gap-1.5"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDelete(item)}
            className="gap-1.5 text-danger hover:bg-danger/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </Button>
        </div>
      </div>

      {/* Primary Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {fieldEntries.map(([key, rawVal]) => {
          const val = String(rawVal);
          const isSensitive = SENSITIVE_FIELD_KEYS.has(key);
          const isRevealed = revealedKeys.has(key);
          const isUrl =
            (key === 'loginUrl' || key === 'urls' || key === 'website') &&
            /^https?:\/\//i.test(val);

          return (
            <div
              key={key}
              className="rounded-xl border border-border bg-background/70 p-3.5 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-text-secondary">
                  {formatFieldLabel(key)}
                </div>
                <div
                  className={cn(
                    'text-[14px] font-medium text-ink mt-0.5 break-all',
                    (isSensitive || key.includes('Number') || key.includes('ifsc')) &&
                      'font-mono tabular-nums'
                  )}
                >
                  {isSensitive && !isRevealed ? '••••••••••••' : val}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isSensitive && (
                  <button
                    type="button"
                    onClick={() => toggleReveal(key)}
                    className="p-1.5 rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated cursor-pointer"
                    aria-label={isRevealed ? `Hide ${key}` : `Reveal ${key}`}
                  >
                    {isRevealed ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                {isUrl && (
                  <a
                    href={val}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg text-text-secondary hover:text-accent hover:bg-surface-elevated"
                    aria-label={`Open ${key}`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopy(formatFieldLabel(key), val, key)}
                  className="p-1.5 rounded-lg text-text-secondary hover:text-accent hover:bg-surface-elevated cursor-pointer"
                  aria-label={`Copy ${key}`}
                >
                  {copiedKey === key ? (
                    <Check className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bank Account Hub: Quick-Add Sub-Records & Linked Items */}
      {(item.type === 'bank_account' || linkedSubRecords.length > 0) && (
        <div className="rounded-xl border border-border bg-background/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-accent" />
              <span>
                {item.type === 'bank_account'
                  ? `Bank Hub & Sub-Records (${linkedSubRecords.length})`
                  : `Linked Bank & Records (${linkedSubRecords.length})`}
              </span>
            </h3>
          </div>

          {item.type === 'bank_account' && onQuickAddLinked && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['bank_login', 'NetBanking'],
                  ['debit_card', 'Debit Card'],
                  ['credit_card', 'Credit Card'],
                  ['upi', 'UPI ID'],
                  ['upi_pin', 'UPI PIN'],
                  ['atm_pin', 'ATM PIN'],
                ] as const
              ).map(([subType, label]) => (
                <button
                  key={subType}
                  type="button"
                  onClick={() => onQuickAddLinked(subType, item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-accent/30 bg-accent/10 text-accent text-xs font-semibold hover:bg-accent/20 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          {linkedSubRecords.length > 0 ? (
            <div className="space-y-2">
              {linkedSubRecords.map((rel) => {
                const rp = (rel.payload ?? {}) as Record<string, string>;
                const sub =
                  rel.type === 'bank_account'
                    ? `${rp.bankName || 'Bank Account'}${rp.accountNumber ? ` •••• ${rp.accountNumber.slice(-4)}` : ''}`
                    : rp.username || rp.upiId || rel.type.replace(/_/g, ' ');
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectItem?.(rel)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface/70 hover:border-accent/40 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">{rel.title}</div>
                      <div className="text-xs text-text-secondary font-mono truncate capitalize">{sub}</div>
                    </div>
                    <Badge variant="accent" className="text-[11px] capitalize shrink-0">
                      {rel.type.replace(/_/g, ' ')}
                    </Badge>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-text-secondary">
              No linked sub-records yet. Use the quick-add buttons above to attach NetBanking, cards, UPI, or PINs directly to this account.
            </p>
          )}
        </div>
      )}

      {/* Custom Fields */}
      {item.customFields && item.customFields.length > 0 && (
        <div className="rounded-xl border border-border bg-background/50 p-4 space-y-2.5">
          <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-text-secondary">
            Custom Fields ({item.customFields.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {item.customFields.map((cf) => (
              <div
                key={cf.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border bg-surface/60"
              >
                <div className="min-w-0">
                  <div className="text-xs text-text-secondary">{cf.label}</div>
                  <div className="text-[13px] font-mono font-medium text-ink break-all">
                    {cf.value || '—'}
                  </div>
                </div>
                {cf.value && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(cf.label, cf.value, cf.id)}
                    className="p-1.5 rounded-lg text-text-secondary hover:text-accent cursor-pointer shrink-0"
                    aria-label={`Copy ${cf.label}`}
                  >
                    {copiedKey === cf.id ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {notes && (
        <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
          <div className="text-xs font-bold font-mono uppercase tracking-wider text-text-secondary">
            Encrypted Notes
          </div>
          <p className="text-[13px] text-ink/90 whitespace-pre-wrap leading-relaxed">{notes}</p>
        </div>
      )}
    </div>
  );
}
