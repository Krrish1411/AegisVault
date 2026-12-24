import * as React from 'react';
import {
  Key,
  Globe,
  User,
  FileText,
  Calendar,
  ExternalLink,
  Edit2,
  Trash2,
  Copy,
  Check,
  Star,
  History,
  Archive,
  RotateCcw,
  Clock,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Sheet } from '@/ui/primitives/Sheet';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { Dialog } from '@/ui/primitives/Dialog';
import type { VaultItemEnvelope, LoginPayload } from '@/domain/vault/types';
import { appVaultService } from '@/application/services/AppVaultService';
import { generateTotp, formatTotpCode } from '@/domain/totp/totpEngine';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { sanitizeExternalUrl } from '@/lib/security/sanitize';
import { useSessionStore } from '@/state/sessionStore';
import { useUiStore } from '@/state/uiStore';
import { getNativeAutofillHistory } from '@/storage/sqlite/SqliteVaultRepository';

export interface PasswordDetailSheetProps {
  item: VaultItemEnvelope | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (item: VaultItemEnvelope) => void;
  onDeleted: () => void;
  onItemUpdated?: () => void;
}

export function PasswordDetailSheet({
  item,
  open,
  onOpenChange,
  onEdit,
  onDeleted,
  onItemUpdated,
}: PasswordDetailSheetProps) {
  const addToast = useUiStore((state) => state.addToast);
  const clipboardClearSeconds = useSessionStore((state) => state.clipboardClearSeconds);

  const [copiedUser, setCopiedUser] = React.useState(false);
  const [copiedTotp, setCopiedTotp] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [showTotpSecret, setShowTotpSecret] = React.useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [revealedHistoryIds, setRevealedHistoryIds] = React.useState<Record<string, boolean>>({});
  const [copiedHistoryId, setCopiedHistoryId] = React.useState<string | null>(null);
  const [autofillHistory, setAutofillHistory] = React.useState<{
    lastAutofilledAt: number | null;
    prevAutofilledAt: number | null;
  }>({ lastAutofilledAt: null, prevAutofilledAt: null });

  React.useEffect(() => {
    if (!open || !item?.id) return;
    let active = true;
    void getNativeAutofillHistory(item.id).then((res) => {
      if (active) setAutofillHistory(res);
    });
    return () => {
      active = false;
    };
  }, [open, item?.id]);

  // Live TOTP data
  const [totpData, setTotpData] = React.useState<{
    code: string;
    secondsRemaining: number;
    progress: number;
  } | null>(null);

  const payload = (item?.payload ?? {}) as Partial<LoginPayload>;
  const history = item?.passwordHistory ?? [];
  const rawTotpSecret =
    (payload.totpSecret as string) || ((payload as Record<string, unknown>).totp as string) || '';

  // Timer for live TOTP 6-digit generation
  React.useEffect(() => {
    if (!rawTotpSecret.trim()) {
      setTotpData(null);
      return;
    }
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotp(rawTotpSecret);
        if (active) {
          setTotpData({
            code: res.code,
            secondsRemaining: res.secondsRemaining,
            progress: res.progress,
          });
        }
      } catch {
        if (active) setTotpData(null);
      }
    };
    update();
    const interval = setInterval(update, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [rawTotpSecret]);

  // Find linked secure notes
  const domain = appVaultService.getDecryptedVault();
  const linkedNotes = React.useMemo(() => {
    if (!domain || !item) return [];
    return domain.items.filter((i) => {
      if (i.type !== 'secure_note') return false;
      const notePayload = i.payload as Record<string, unknown>;
      const linked =
        (i.linkedItemIds as string[]) || (notePayload.linkedItemIds as string[]) || [];
      return linked.includes(item.id);
    });
  }, [domain, item]);

  if (!item) return null;

  const handleCopyUsername = async () => {
    if (!payload.username) return;
    const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
    await webClipboard.writeText(payload.username, { autoClearMs: clearMs });
    setCopiedUser(true);
    addToast({
      title: 'Username Copied',
      description:
        clipboardClearSeconds > 0
          ? `Copied to clipboard (auto-clears in ${clipboardClearSeconds} seconds).`
          : 'Copied to clipboard.',
    });
    setTimeout(() => setCopiedUser(false), 2000);
  };

  const handleCopyTotpCode = async () => {
    if (!totpData?.code) return;
    const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
    await webClipboard.writeText(totpData.code, { autoClearMs: clearMs });
    setCopiedTotp(true);
    addToast({
      title: '2FA Code Copied',
      description:
        clipboardClearSeconds > 0
          ? `6-digit verification code copied (auto-clears in ${clipboardClearSeconds}s).`
          : '6-digit verification code copied.',
    });
    setTimeout(() => setCopiedTotp(false), 2000);
  };

  const handleCopyTotpSecret = async () => {
    if (!rawTotpSecret) return;
    const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
    await webClipboard.writeText(rawTotpSecret, { autoClearMs: clearMs });
    setCopiedSecret(true);
    addToast({
      title: '2FA Secret Key Copied',
      description: 'Copied authenticator secret to clipboard.',
    });
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await appVaultService.deleteItem(item.id);
      addToast({
        title: 'Item Deleted',
        description: `"${item.title}" removed from your encrypted vault.`,
        variant: 'default',
      });
      setShowDeleteConfirm(false);
      onOpenChange(false);
      onDeleted();
    } catch (err) {
      addToast({
        title: 'Delete Failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleArchive = async () => {
    try {
      await appVaultService.toggleArchiveItem(item.id);
      addToast({
        title: item.archived ? 'Item Unarchived' : 'Item Archived',
        description: item.archived
          ? `"${item.title}" moved to active vault items.`
          : `"${item.title}" moved to archive.`,
        variant: 'default',
      });
      onItemUpdated?.();
      onOpenChange(false);
    } catch (err) {
      addToast({
        title: 'Failed to update archive status',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    }
  };

  const handleToggleFavorite = async () => {
    try {
      await appVaultService.toggleFavoriteItem(item.id);
      addToast({
        title: item.favorite ? 'Removed from Favorites' : 'Added to Favorites',
        description: `"${item.title}" favorite status updated.`,
        variant: 'default',
      });
      onItemUpdated?.();
    } catch (err) {
      addToast({
        title: 'Failed to update favorite status',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    }
  };

  const handleRestorePassword = async (historyEntryId: string) => {
    try {
      await appVaultService.restorePasswordFromHistory(item.id, historyEntryId);
      addToast({
        title: 'Password Restored',
        description: 'Selected historical password has been restored.',
        variant: 'success',
      });
      onItemUpdated?.();
    } catch (err) {
      addToast({
        title: 'Failed to restore password',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    }
  };

  const handleDeleteHistoryEntry = async (historyEntryId: string) => {
    try {
      await appVaultService.deletePasswordHistoryEntry(item.id, historyEntryId);
      addToast({
        title: 'History Entry Deleted',
        description: 'Password history entry removed.',
        variant: 'default',
      });
      onItemUpdated?.();
    } catch (err) {
      addToast({
        title: 'Failed to delete history entry',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    }
  };

  const handleClearHistory = async () => {
    try {
      await appVaultService.clearPasswordHistory(item.id);
      addToast({
        title: 'History Cleared',
        description: 'All historical passwords deleted for this item.',
        variant: 'default',
      });
      onItemUpdated?.();
    } catch (err) {
      addToast({
        title: 'Failed to clear history',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'danger',
      });
    }
  };

  const expiresAt = payload.expiresAt ?? item.expiresAt;
  const lastRotated = payload.lastPasswordRotatedAt ?? item.updatedAt;
  const now = Date.now();
  let expiryInfo: { label: string; variant: 'danger' | 'warning' | 'default' } | null = null;
  if (expiresAt) {
    const expiryTime = new Date(expiresAt).getTime();
    if (!isNaN(expiryTime)) {
      if (expiryTime <= now) {
        const daysAgo = Math.max(0, Math.floor((now - expiryTime) / 86400000));
        expiryInfo = {
          label: daysAgo === 0 ? 'Expired today' : `Expired ${daysAgo}d ago`,
          variant: 'danger',
        };
      } else {
        const daysLeft = Math.max(1, Math.ceil((expiryTime - now) / 86400000));
        expiryInfo = {
          label: `Expires in ${daysLeft}d`,
          variant: daysLeft <= 14 ? 'warning' : 'default',
        };
      }
    }
  }
  const passwordAgeDays = Math.max(0, Math.floor((now - new Date(lastRotated).getTime()) / 86400000));

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={item.title}
        description={`Login credential • Last updated ${new Date(item.updatedAt).toLocaleDateString()}`}
      >
        <div className="space-y-6 pt-4">
          {/* Header Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="default">Login</Badge>
              {item.favorite && (
                <Badge variant="accent" className="flex items-center gap-1">
                  <Star className="h-3 w-3 fill-current" />
                  <span>Favorite</span>
                </Badge>
              )}
              {item.archived && (
                <Badge variant="warning" className="flex items-center gap-1">
                  <Archive className="h-3 w-3" />
                  <span>Archived</span>
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleToggleFavorite}
                title={item.favorite ? 'Unmark Favorite' : 'Mark Favorite'}
                className="h-8 px-2 text-xs"
              >
                <Star className={`h-3.5 w-3.5 ${item.favorite ? 'text-warning fill-current' : ''}`} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleToggleArchive}
                title={item.archived ? 'Restore to Active' : 'Archive Item'}
                className="h-8 px-2 text-xs text-text-muted hover:text-text-primary"
              >
                <Archive className="h-3.5 w-3.5" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(item);
                }}
                className="h-8 gap-1 text-xs"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDeleteConfirm(true)}
                className="h-8 text-xs text-danger hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Credential Details */}
          <div className="space-y-4">
            {/* Username / Email */}
            <div className="space-y-1">
              <span className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                <span>Username / Email</span>
              </span>
              <div className="flex items-center justify-between rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm text-text-primary">
                <span className="font-mono truncate">{payload.username || '—'}</span>
                {payload.username && (
                  <button
                    type="button"
                    onClick={handleCopyUsername}
                    className="p-1 text-text-muted hover:text-text-primary transition-colors"
                    title="Copy username"
                  >
                    {copiedUser ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                  <Key className="h-3.5 w-3.5" />
                  <span>Password</span>
                </span>
                {expiryInfo && (
                  <Badge variant={expiryInfo.variant} className="text-[10px] h-4.5 px-1.5 gap-1 font-mono">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{expiryInfo.label}</span>
                  </Badge>
                )}
              </div>
              <SecretInput
                value={payload.password ?? ''}
                readOnly
                allowCopy={true}
                onCopied={() => {
                  addToast({
                    title: 'Password Copied',
                    description:
                      clipboardClearSeconds > 0
                        ? `Copied to clipboard. Auto-clears in ${clipboardClearSeconds} seconds.`
                        : 'Copied to clipboard.',
                  });
                }}
              />
              <div className="flex items-center justify-between text-[10px] text-text-muted pt-0.5 px-0.5">
                <span>Age: {passwordAgeDays} {passwordAgeDays === 1 ? 'day' : 'days'}</span>
                {expiresAt && !isNaN(new Date(expiresAt).getTime()) && (
                  <span>Policy expiry: {new Date(expiresAt).toLocaleDateString()}</span>
                )}
              </div>
            </div>

            {/* Website URL */}
            {payload.urls && payload.urls.length > 0 && (
              <div className="space-y-1">
                <span className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Website</span>
                </span>
                <div className="flex items-center justify-between rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm">
                  <span className="truncate text-accent">{payload.urls[0]}</span>
                  {(() => {
                    const safeUrl = sanitizeExternalUrl(payload.urls[0]);
                    return safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="p-1 text-text-muted hover:text-text-primary"
                        aria-label="Open website"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : null;
                  })()}
                </div>
              </div>
            )}

            {/* Notes */}
            {payload.notes && (
              <div className="space-y-1">
                <span className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  <span>Notes</span>
                </span>
                <div className="rounded-md border border-border bg-surface-subtle p-3 text-xs text-text-primary whitespace-pre-wrap leading-relaxed">
                  {payload.notes}
                </div>
              </div>
            )}

            {/* Two-Factor Authentication (TOTP / 2FA) */}
            {rawTotpSecret && (
              <div className="rounded-xl border border-accent/30 bg-accent/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Two-Factor Authenticator (2FA)</span>
                  </span>
                  {totpData && (
                    <span className="text-xs font-mono font-bold text-accent px-2 py-0.5 rounded bg-accent/15 border border-accent/25">
                      {totpData.secondsRemaining}s
                    </span>
                  )}
                </div>

                {totpData ? (
                  <div className="flex items-center justify-between">
                    <span className="text-2xl sm:text-3xl font-mono font-extrabold tracking-widest text-ink select-all">
                      {formatTotpCode(totpData.code)}
                    </span>
                    <Button
                      size="sm"
                      onClick={handleCopyTotpCode}
                      className="gap-1.5 text-xs font-semibold cursor-pointer active:scale-95"
                    >
                      {copiedTotp ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedTotp ? 'Copied' : 'Copy Code'}</span>
                    </Button>
                  </div>
                ) : (
                  <div className="text-xs text-text-muted">Calculating verification code...</div>
                )}

                {totpData && (
                  <div className="w-full bg-moss rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-accent h-1.5 transition-all duration-1000 ease-linear"
                      style={{ width: `${(totpData.secondsRemaining / 30) * 100}%` }}
                    />
                  </div>
                )}

                {/* 2FA Secret Key / URI field */}
                <div className="pt-2 border-t border-accent/20 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-text-muted">
                    <span className="font-mono uppercase tracking-wider">2FA Secret / Key</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowTotpSecret(!showTotpSecret)}
                        className="text-text-muted hover:text-text-primary"
                        title={showTotpSecret ? 'Hide secret' : 'Show secret'}
                      >
                        {showTotpSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyTotpSecret}
                        className="text-accent hover:underline inline-flex items-center gap-1"
                      >
                        {copiedSecret ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedSecret ? 'Copied' : 'Copy Secret'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="font-mono text-xs text-text-primary bg-surface-subtle p-2 rounded border border-border break-all">
                    {showTotpSecret ? rawTotpSecret : '••••••••••••••••••••••••'}
                  </p>
                </div>
              </div>
            )}

            {/* Password Change & Rotation History Log */}
            <div className="pt-3 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  <History className="h-4 w-4 text-accent" />
                  <span>Password Change & History Log</span>
                  <span className="text-[11px] text-text-muted">
                    ({history.length > 0 ? `${history.length} change${history.length === 1 ? '' : 's'}` : 'Original'})
                  </span>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="text-[11px] text-danger hover:underline cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
              </div>

              {/* Timeline Items */}
              <div className="space-y-2.5">
                {/* Active Password Status */}
                <div className="p-2.5 rounded-lg border border-accent/20 bg-accent/5 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-accent font-semibold">
                    <span>Active Password (Current)</span>
                    <span>In use since {new Date(lastRotated).toLocaleDateString()}</span>
                  </div>
                  <p className="text-[11px] text-text-muted">
                    {history.length > 0
                      ? 'Replaced the previous historical password below.'
                      : 'Original password set when credential was created.'}
                  </p>
                </div>

                {/* History Revisions Timeline */}
                {history.map((h, idx) => {
                  const isRevealed = Boolean(revealedHistoryIds[h.id]);
                  const isOriginal = idx === history.length - 1;
                  return (
                    <div key={h.id} className="rounded-lg border border-border bg-surface-subtle p-2.5 text-xs space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-text-muted">
                        <span className="font-medium text-text-primary">
                          {isOriginal ? 'Original Password' : `Previous Password #${history.length - idx}`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRestorePassword(h.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline font-medium cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHistoryEntry(h.id)}
                            className="text-[11px] text-danger hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="text-[11px] text-text-muted flex items-center justify-between">
                        <span>
                          {isOriginal
                            ? `Created: ${new Date(item.createdAt).toLocaleDateString()}`
                            : `Changed on: ${new Date(h.archivedAt).toLocaleDateString()}`}
                        </span>
                        <span>
                          Replaced by: {idx === 0 ? 'Active Password (above)' : `Password #${history.length - idx + 1}`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between font-mono text-xs bg-surface px-2.5 py-1.5 rounded border border-border">
                        <span className="truncate tracking-wider font-mono">
                          {isRevealed ? h.password : '••••••••••••••••'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedHistoryIds((prev) => ({ ...prev, [h.id]: !prev[h.id] }))
                            }
                            className="text-text-muted hover:text-text-primary cursor-pointer"
                            title={isRevealed ? 'Hide password' : 'Show password'}
                          >
                            {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
                              await webClipboard.writeText(h.password, { autoClearMs: clearMs });
                              setCopiedHistoryId(h.id);
                              setTimeout(() => setCopiedHistoryId(null), 2000);
                            }}
                            className="text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                            title="Copy past password"
                          >
                            {copiedHistoryId === h.id ? (
                              <Check className="h-3 w-3 text-success" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Autofill Activity (last 2 timestamps on Android) */}
            <div className="pt-3 border-t border-border space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                <Clock className="h-4 w-4 text-accent" />
                <span>Recent Autofill Activity</span>
              </div>
              {autofillHistory.lastAutofilledAt ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs">
                    <span className="font-medium text-text-primary">Last autofilled</span>
                    <span className="font-mono text-[11px] text-text-secondary">
                      {new Date(autofillHistory.lastAutofilledAt).toLocaleString()}
                    </span>
                  </div>
                  {autofillHistory.prevAutofilledAt && (
                    <div className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs">
                      <span className="font-medium text-text-secondary">Previous autofill</span>
                      <span className="font-mono text-[11px] text-text-muted">
                        {new Date(autofillHistory.prevAutofilledAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-text-muted rounded-lg border border-border bg-surface-subtle px-3 py-2">
                  Not autofilled on this device yet.
                </p>
              )}
            </div>

            {/* Linked Secure Notes */}
            {linkedNotes.length > 0 && (
              <div className="pt-3 border-t border-border space-y-2">
                <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-accent" />
                  <span>Linked Secure Notes ({linkedNotes.length})</span>
                </span>
                <div className="space-y-1.5">
                  {linkedNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-2.5 rounded-lg border border-border bg-surface-subtle flex items-center justify-between text-xs"
                    >
                      <div className="truncate">
                        <span className="font-medium text-text-primary block truncate">{note.title}</span>
                        <span className="text-[10px] text-text-muted font-mono">
                          Updated {new Date(note.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant="default" className="text-[10px]">
                        Secure Note
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata Footer */}
            <div className="pt-4 border-t border-border space-y-1 text-[11px] text-text-muted">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>Created: {new Date(item.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>Updated: {new Date(item.updatedAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </Sheet>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete Credential"
        description={`Are you sure you want to permanently delete "${item.title}"? This item will be removed from your encrypted vault.`}
      >
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDeleteConfirm(false)}
            disabled={isDeleting}
          >
            Cancel
          </Button>

          <Button
            variant="danger"
            size="sm"
            onClick={handleDelete}
            isLoading={isDeleting}
            disabled={isDeleting}
          >
            Delete Item
          </Button>
        </div>
      </Dialog>
    </>
  );
}
