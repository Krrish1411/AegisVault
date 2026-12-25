import * as React from 'react';
import {
  ArrowLeft,
  Star,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  Zap,
  Save,
  X,
  Wand2,
  CreditCard,
  FileText,
} from 'lucide-react';
import { getMonogram, toOpenableUrl, type ItemDetailResponse } from './types';

interface ItemDetailPaneProps {
  itemId: string;
  isCurrentSite?: boolean;
  showBack?: boolean;
  copiedKey: string | null;
  onBack?: () => void;
  onFill?: (id: string) => void;
  onCopy: (text: string, key: string) => void;
  onChanged: () => void;
  onDeleted: () => void;
  onOpenGenerator?: (onUse: (password: string) => void) => void;
}

export function ItemDetailPane({
  itemId,
  isCurrentSite,
  showBack,
  copiedKey,
  onBack,
  onFill,
  onCopy,
  onChanged,
  onDeleted,
  onOpenGenerator,
}: ItemDetailPaneProps) {
  const [detail, setDetail] = React.useState<ItemDetailResponse['item'] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [showCvv, setShowCvv] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [totp, setTotp] = React.useState<{ code: string; secondsRemaining: number } | null>(null);

  const [form, setForm] = React.useState({
    title: '',
    username: '',
    password: '',
    url: '',
    totpSecret: '',
    notes: '',
    favorite: false,
  });

  const loadDetail = React.useCallback(async () => {
    setLoading(true);
    setError('');
    setEditing(false);
    setConfirmDelete(false);
    setShowPassword(false);
    setShowCvv(false);
    const res = (await browser.runtime.sendMessage({
      type: 'GET_ITEM_DETAIL',
      id: itemId,
    })) as ItemDetailResponse;
    setLoading(false);
    if (!res.ok || !res.item) {
      setError(res.error ?? 'Could not load item.');
      setDetail(null);
      return;
    }
    setDetail(res.item);
    setForm({
      title: res.item.title,
      username: res.item.username ?? '',
      password: res.item.password ?? '',
      url: res.item.urls?.[0] ?? '',
      totpSecret: res.item.totpSecret ?? '',
      notes: res.item.notes ?? '',
      favorite: res.item.favorite,
    });
  }, [itemId]);

  React.useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  React.useEffect(() => {
    if (!detail?.totpSecret) {
      setTotp(null);
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      const res = (await browser.runtime.sendMessage({
        type: 'GET_TOTP',
        id: detail.id,
      })) as { ok: boolean; code?: string; secondsRemaining?: number };
      if (!cancelled && res.ok && res.code) {
        setTotp({ code: res.code, secondsRemaining: res.secondsRemaining ?? 30 });
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [detail?.id, detail?.totpSecret]);

  const isCard = detail?.type === 'credit_card' || detail?.type === 'debit_card';
  const isNote = detail?.type === 'secure_note';
  const isLogin = !isCard && !isNote;

  const handleToggleFavorite = async () => {
    if (!detail) return;
    const res = (await browser.runtime.sendMessage({
      type: 'TOGGLE_FAVORITE',
      id: detail.id,
    })) as { ok: boolean; favorite?: boolean };
    if (res.ok) {
      setDetail({ ...detail, favorite: Boolean(res.favorite) });
      setForm((f) => ({ ...f, favorite: Boolean(res.favorite) }));
      onChanged();
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'UPDATE_LOGIN',
      id: detail.id,
      title: form.title,
      username: form.username,
      password: form.password,
      urls: form.url.trim() ? [form.url.trim()] : [],
      totpSecret: form.totpSecret.trim(),
      notes: form.notes,
      favorite: form.favorite,
    })) as { ok: boolean; error?: string };
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to save changes.');
      return;
    }
    setEditing(false);
    await loadDetail();
    onChanged();
  };

  const handleDelete = async () => {
    if (!detail) return;
    const res = (await browser.runtime.sendMessage({
      type: 'DELETE_LOGIN',
      id: detail.id,
    })) as { ok: boolean; error?: string };
    if (!res.ok) {
      setError(res.error ?? 'Failed to delete item.');
      return;
    }
    onDeleted();
  };

  if (loading) {
    return (
      <div style={{ padding: 20, color: 'var(--muted)', fontSize: 12.5 }}>Loading item details…</div>
    );
  }

  if (error && !detail) {
    return (
      <div style={{ padding: 16 }}>
        {showBack && onBack && (
          <button type="button" className="ext-btn ext-btn-ghost" onClick={onBack} style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> Back
          </button>
        )}
        <div className="ext-alert ext-alert-error">{error}</div>
      </div>
    );
  }

  if (!detail) return null;

  const tone = getMonogram(detail.title);
  const openUrl = toOpenableUrl(detail.urls?.[0]);

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
      {/* Top Action Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {showBack && onBack && (
            <button
              type="button"
              className="ext-icon-btn"
              onClick={onBack}
              aria-label="Back to list"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          <div
            className="ext-monogram"
            style={{
              width: 38,
              height: 38,
              background: isCard ? 'var(--warning-soft)' : tone.bg,
              color: isCard ? 'var(--warning)' : tone.fg,
              borderColor: 'transparent',
            }}
            aria-hidden="true"
          >
            {isCard ? <CreditCard size={17} /> : isNote ? <FileText size={17} /> : tone.initials}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {detail.title}
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>
              {isCard ? 'Payment Card' : isNote ? 'Secure Note' : 'Login Credential'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="ext-icon-btn"
            aria-label={detail.favorite ? 'Remove favorite' : 'Add favorite'}
            title={detail.favorite ? 'Unfavorite' : 'Favorite'}
            onClick={() => void handleToggleFavorite()}
          >
            <Star
              size={15}
              fill={detail.favorite ? 'var(--warning)' : 'none'}
              color={detail.favorite ? 'var(--warning)' : 'var(--muted)'}
            />
          </button>
          {isLogin && !editing && (
            <button
              type="button"
              className="ext-icon-btn"
              aria-label="Edit login"
              title="Edit"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} />
            </button>
          )}
          {isLogin && (
            <button
              type="button"
              className="ext-icon-btn"
              aria-label="Delete login"
              title="Delete"
              style={{ color: 'var(--danger)' }}
              onClick={() => setConfirmDelete((v) => !v)}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {error && <div className="ext-alert ext-alert-error">{error}</div>}

      {confirmDelete && (
        <div className="ext-card" style={{ borderColor: 'var(--danger)', background: 'var(--danger-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600 }}>Delete this login?</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="ext-btn" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button type="button" className="ext-btn ext-btn-danger" onClick={() => void handleDelete()}>Delete</button>
          </div>
        </div>
      )}

      {isLogin && isCurrentSite && onFill && !editing && (
        <button
          type="button"
          className="ext-btn ext-btn-primary"
          style={{ width: '100%', minHeight: 38 }}
          onClick={() => onFill(detail.id)}
        >
          <Zap size={14} /> Fill on Current Site
        </button>
      )}

      {/* Edit Mode */}
      {editing ? (
        <form className="ext-card" onSubmit={(e) => void handleSave(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label className="ext-label" htmlFor="edit-title">Title</label>
            <input
              id="edit-title"
              className="ext-input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. GitHub"
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="edit-username">Username / Email</label>
            <input
              id="edit-username"
              className="ext-input"
              value={form.username}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label className="ext-label" htmlFor="edit-password" style={{ marginBottom: 0 }}>Password</label>
              {onOpenGenerator && (
                <button
                  type="button"
                  className="ext-btn ext-btn-ghost"
                  style={{ minHeight: 22, padding: '0 6px', fontSize: 11, color: 'var(--accent-hover)' }}
                  onClick={() =>
                    onOpenGenerator((generated) => setForm((prev) => ({ ...prev, password: generated })))
                  }
                >
                  <Wand2 size={11} /> Generate
                </button>
              )}
            </div>
            <input
              id="edit-password"
              type={showPassword ? 'text' : 'password'}
              className="ext-input mono"
              value={form.password}
              autoComplete="new-password"
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="edit-url">Website URL</label>
            <input
              id="edit-url"
              className="ext-input"
              value={form.url}
              spellCheck={false}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://example.com"
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="edit-totp">2FA / TOTP Secret (optional)</label>
            <input
              id="edit-totp"
              className="ext-input mono"
              value={form.totpSecret}
              spellCheck={false}
              onChange={(e) => setForm({ ...form, totpSecret: e.target.value })}
              placeholder="JBSWY3DPEHPK3PXP…"
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="edit-notes">Notes</label>
            <textarea
              id="edit-notes"
              className="ext-textarea"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Recovery hints or extra details…"
            />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" className="ext-btn" onClick={() => setEditing(false)}>
              <X size={13} /> Cancel
            </button>
            <button type="submit" className="ext-btn ext-btn-primary" disabled={saving}>
              <Save size={13} /> {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : isCard ? (
        <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <FieldRow
            label="Cardholder"
            value={detail.cardholderName || '—'}
            copied={copiedKey === 'ch'}
            onCopy={detail.cardholderName ? () => onCopy(detail.cardholderName!, 'ch') : undefined}
          />
          <FieldRow
            label="Card Number"
            value={detail.cardNumber || '—'}
            mono
            copied={copiedKey === 'cn'}
            onCopy={detail.cardNumber ? () => onCopy(detail.cardNumber!, 'cn') : undefined}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <FieldRow
              label="Expiry"
              value={detail.expiryMonth && detail.expiryYear ? `${detail.expiryMonth}/${detail.expiryYear}` : '—'}
              mono
            />
            <FieldRow
              label="CVV"
              value={detail.cvv ? (showCvv ? detail.cvv : '•••') : '—'}
              mono
              revealed={showCvv}
              onToggleReveal={detail.cvv ? () => setShowCvv((v) => !v) : undefined}
              copied={copiedKey === 'cvv'}
              onCopy={detail.cvv ? () => onCopy(detail.cvv!, 'cvv') : undefined}
            />
          </div>
          {detail.notes && (
            <div>
              <div className="ext-label">Notes</div>
              <div style={{ fontSize: 12, whiteSpace: 'pre-wrap', color: 'var(--ink)' }}>{detail.notes}</div>
            </div>
          )}
        </div>
      ) : isNote ? (
        <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="ext-label" style={{ marginBottom: 0 }}>Secure Note</span>
            {detail.noteContent && (
              <button
                type="button"
                className="ext-btn"
                style={{ minHeight: 26, padding: '2px 8px', fontSize: 11 }}
                onClick={() => onCopy(detail.noteContent!, 'note')}
              >
                {copiedKey === 'note' ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
                {copiedKey === 'note' ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
          <div style={{ fontSize: 12.5, whiteSpace: 'pre-wrap', lineHeight: 1.55, color: 'var(--ink)' }}>
            {detail.noteContent || detail.notes || 'Empty note'}
          </div>
        </div>
      ) : (
        <>
          <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <FieldRow
              label="Username / Email"
              value={detail.username || '—'}
              copied={copiedKey === 'user'}
              onCopy={detail.username ? () => onCopy(detail.username!, 'user') : undefined}
            />
            <FieldRow
              label="Password"
              value={detail.password ? (showPassword ? detail.password : '••••••••••••') : '—'}
              mono
              revealed={showPassword}
              onToggleReveal={detail.password ? () => setShowPassword((v) => !v) : undefined}
              copied={copiedKey === 'pass'}
              onCopy={detail.password ? () => onCopy(detail.password!, 'pass') : undefined}
            />

            {totp && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: 'var(--accent-soft)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  <div className="ext-label" style={{ marginBottom: 2, color: 'var(--accent-hover)' }}>
                    <KeyRound size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    One-Time Code (2FA)
                  </div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.12em' }}>
                    {totp.code.slice(0, 3)} {totp.code.slice(3)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: totp.secondsRemaining <= 7 ? 'var(--warning)' : 'var(--muted)',
                    }}
                  >
                    {totp.secondsRemaining}s
                  </span>
                  <button
                    type="button"
                    className="ext-btn ext-btn-primary"
                    style={{ minHeight: 30, padding: '4px 10px' }}
                    onClick={() => onCopy(totp.code, 'totp')}
                  >
                    {copiedKey === 'totp' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey === 'totp' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {detail.urls && detail.urls.length > 0 && (
              <div>
                <div className="ext-label">Website</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      fontSize: 12.5,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: 'var(--accent-hover)',
                    }}
                  >
                    {detail.urls[0]}
                  </span>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="ext-icon-btn"
                      style={{ width: 26, height: 26 }}
                      aria-label="Copy URL"
                      onClick={() => onCopy(detail.urls![0]!, 'url')}
                    >
                      {copiedKey === 'url' ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
                    </button>
                    {openUrl && (
                      <a
                        href={openUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ext-icon-btn"
                        style={{ width: 26, height: 26 }}
                        aria-label="Open website in new tab"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {detail.notes && (
            <div className="ext-card">
              <div className="ext-label">Notes</div>
              <div style={{ fontSize: 12.5, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{detail.notes}</div>
            </div>
          )}

          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            Updated {new Date(detail.updatedAt).toLocaleDateString()}
          </div>
        </>
      )}
    </div>
  );
}

function FieldRow({
  label,
  value,
  mono,
  revealed,
  copied,
  onToggleReveal,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  revealed?: boolean;
  copied?: boolean;
  onToggleReveal?: () => void;
  onCopy?: () => void;
}) {
  return (
    <div>
      <div className="ext-label">{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          className={mono ? 'mono' : undefined}
          style={{
            fontSize: 13,
            wordBreak: 'break-all',
            minWidth: 0,
            flex: 1,
          }}
        >
          {value}
        </span>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {onToggleReveal && (
            <button
              type="button"
              className="ext-icon-btn"
              style={{ width: 28, height: 28 }}
              aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
              onClick={onToggleReveal}
            >
              {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          )}
          {onCopy && (
            <button
              type="button"
              className="ext-icon-btn"
              style={{ width: 28, height: 28 }}
              aria-label={`Copy ${label}`}
              onClick={onCopy}
            >
              {copied ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
