import * as React from 'react';
import { ArrowLeft, Save, Wand2 } from 'lucide-react';
import { generatePassword, calculatePasswordEntropy } from '@aegis/domain/generator/secretGenerator';
import type { VaultItemType } from '@aegis/domain/vault/types';
import { ITEM_TYPE_LABELS, type FullItemRecord } from './types';
import { useSlidingPill } from './motion';

interface UniversalItemFormProps {
  existingItem?: FullItemRecord | null;
  defaultType?: VaultItemType;
  defaultUrl?: string;
  showBack?: boolean;
  onCancel: () => void;
  onSaved: (id: string) => void;
}

const QUICK_TYPES: Array<{ type: VaultItemType; label: string }> = [
  { type: 'login', label: 'Login' },
  { type: 'bank_account', label: 'Bank' },
  { type: 'upi', label: 'UPI' },
  { type: 'debit_card', label: 'Card' },
  { type: 'pan', label: 'ID / Doc' },
  { type: 'secure_note', label: 'Note' },
  { type: 'api_key', label: 'Dev Key' },
];

export function UniversalItemForm({
  existingItem,
  defaultType = 'login',
  defaultUrl = '',
  showBack = true,
  onCancel,
  onSaved,
}: UniversalItemFormProps) {
  const [itemType, setItemType] = React.useState<VaultItemType>(existingItem?.type ?? defaultType);
  const [title, setTitle] = React.useState(existingItem?.title ?? '');
  const [fields, setFields] = React.useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    if (existingItem) {
      for (const [k, v] of Object.entries(existingItem.payload)) {
        if (typeof v === 'string') out[k] = v;
        if (k === 'urls' && Array.isArray(v) && typeof v[0] === 'string') out.url = v[0];
      }
    } else if (defaultUrl) {
      out.url = defaultUrl;
    }
    return out;
  });
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  const pill = useSlidingPill(itemType, existingItem?.id ?? 'new');

  const setField = (key: string, val: string) => setFields((prev) => ({ ...prev, [key]: val }));

  const fillGenerated = (key = 'password') => {
    const res = generatePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    setField(key, res.secret);
  };

  const pwValue = fields.password ?? '';
  const pwStrength = pwValue ? calculatePasswordEntropy(pwValue) : null;
  const strengthScale = pwStrength ? Math.min(1, Math.max(0.18, pwStrength.entropyBits / 100)) : 0;
  const strengthColor = !pwStrength
    ? 'var(--border)'
    : pwStrength.strength === 'weak'
      ? 'var(--danger)'
      : pwStrength.strength === 'fair'
        ? 'var(--warning)'
        : 'var(--success)';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !fields.url?.trim() && !fields.bankName?.trim()) {
      setError('Enter a title to save this item.');
      return;
    }
    setSaving(true);
    setError('');

    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      if (k === 'url') continue;
      if (v.trim() !== '') payload[k] = v.trim();
    }
    if (itemType === 'login' || itemType === 'email' || itemType === 'application' || itemType === 'bank_login') {
      payload.urls = fields.url?.trim() ? [fields.url.trim()] : [];
    }

    const res = (await browser.runtime.sendMessage({
      type: 'UPSERT_ITEM',
      id: existingItem?.id,
      itemType,
      title: title.trim() || fields.bankName?.trim() || ITEM_TYPE_LABELS[itemType] || 'Untitled',
      favorite: existingItem?.favorite,
      payload,
    })) as { ok: boolean; id?: string; error?: string };

    setSaving(false);
    if (!res.ok || !res.id) {
      setError(res.error ?? 'Could not save item.');
      return;
    }
    onSaved(res.id);
  };

  return (
    <form
      className="panel-enter"
      onSubmit={(e) => void handleSubmit(e)}
      style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {showBack && (
          <button type="button" className="ext-icon-btn" onClick={onCancel} aria-label="Back">
            <ArrowLeft size={16} />
          </button>
        )}
        <div style={{ fontSize: 15, fontWeight: 700 }}>
          {existingItem ? `Edit ${ITEM_TYPE_LABELS[existingItem.type] ?? 'Item'}` : 'New Vault Item'}
        </div>
      </div>

      {!existingItem && (
        <div ref={pill.containerRef} className="ext-pill-row sliding-pill-track" role="tablist" aria-label="Item type">
          <div className="sliding-pill-thumb" style={pill.thumbStyle} aria-hidden="true" />
          {QUICK_TYPES.map((t) => (
            <button
              key={t.type}
              ref={pill.registerItem(t.type)}
              type="button"
              role="tab"
              aria-selected={itemType === t.type}
              className={`ext-pill${itemType === t.type ? ' active' : ''}`}
              onClick={() => setItemType(t.type)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {error && <div className="ext-alert ext-alert-error shake-error">{error}</div>}

      <div className="vault-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <FormInput id="u-title" label="Title" value={title} onChange={setTitle} placeholder="e.g. GitHub, HDFC Bank, Visa…" />

        {(itemType === 'login' || itemType === 'email' || itemType === 'application') && (
          <>
            <FormInput id="u-url" label="Website URL" value={fields.url ?? ''} onChange={(v) => setField('url', v)} placeholder="https://example.com" />
            <FormInput id="u-user" label="Username / Email" value={fields.username ?? ''} onChange={(v) => setField('username', v)} placeholder="you@example.com" />
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label className="ext-label" htmlFor="u-pw" style={{ marginBottom: 0 }}>Password</label>
                <button
                  type="button"
                  className="ext-btn ext-btn-ghost"
                  style={{ minHeight: 22, padding: '0 6px', fontSize: 11, color: 'var(--accent-hover)' }}
                  onClick={() => fillGenerated('password')}
                >
                  <Wand2 size={11} /> Generate
                </button>
              </div>
              <input
                id="u-pw"
                type="password"
                className="ext-input mono"
                value={pwValue}
                onChange={(e) => setField('password', e.target.value)}
                placeholder="Enter or generate password…"
              />
              {pwValue && (
                <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-elevated)', marginTop: 6, overflow: 'hidden' }}>
                  <div
                    className="strength-bar-fill"
                    style={{ background: strengthColor, transform: `scaleX(${strengthScale})` }}
                  />
                </div>
              )}
            </div>
            <FormInput id="u-totp" label="2FA / TOTP Secret (optional)" value={fields.totpSecret ?? ''} onChange={(v) => setField('totpSecret', v)} placeholder="JBSWY3DPEHPK3PXP…" mono />
          </>
        )}

        {(itemType === 'bank_account' || itemType === 'bank_login' || itemType === 'bank_profile') && (
          <>
            <FormInput id="u-bank" label="Bank Name" value={fields.bankName ?? ''} onChange={(v) => setField('bankName', v)} placeholder="e.g. HDFC Bank" />
            <FormInput id="u-acct" label="Account Number" value={fields.accountNumber ?? ''} onChange={(v) => setField('accountNumber', v)} mono />
            <FormInput id="u-ifsc" label="IFSC / Routing Code" value={fields.ifscCode ?? ''} onChange={(v) => setField('ifscCode', v)} mono />
            <FormInput id="u-cust" label="Customer / User ID" value={fields.username ?? fields.customerId ?? ''} onChange={(v) => setField('username', v)} mono />
            <FormInput id="u-bpw" label="Login Password" value={fields.password ?? ''} onChange={(v) => setField('password', v)} secret mono />
            <FormInput id="u-mpin" label="MPIN / ATM PIN" value={fields.mpin ?? ''} onChange={(v) => setField('mpin', v)} secret mono />
          </>
        )}

        {(itemType === 'upi' || itemType === 'upi_pin' || itemType === 'atm_pin') && (
          <>
            <FormInput id="u-upi" label="UPI ID" value={fields.upiId ?? ''} onChange={(v) => setField('upiId', v)} placeholder="name@bank" mono />
            <FormInput id="u-upin" label="UPI / ATM PIN" value={fields.upiPin ?? fields.pin ?? ''} onChange={(v) => setField(itemType === 'atm_pin' ? 'pin' : 'upiPin', v)} secret mono />
            <FormInput id="u-ubank" label="Linked Bank" value={fields.bankName ?? ''} onChange={(v) => setField('bankName', v)} />
          </>
        )}

        {(itemType === 'debit_card' || itemType === 'credit_card') && (
          <>
            <FormInput id="u-ch" label="Cardholder Name" value={fields.cardholderName ?? ''} onChange={(v) => setField('cardholderName', v)} />
            <FormInput id="u-cn" label="Card Number" value={fields.cardNumber ?? ''} onChange={(v) => setField('cardNumber', v)} mono />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <FormInput id="u-em" label="MM" value={fields.expiryMonth ?? ''} onChange={(v) => setField('expiryMonth', v)} placeholder="08" mono />
              <FormInput id="u-ey" label="YY / YYYY" value={fields.expiryYear ?? ''} onChange={(v) => setField('expiryYear', v)} placeholder="29" mono />
              <FormInput id="u-cvv" label="CVV" value={fields.cvv ?? ''} onChange={(v) => setField('cvv', v)} secret mono />
            </div>
            <FormInput id="u-cpin" label="Card PIN (optional)" value={fields.pin ?? ''} onChange={(v) => setField('pin', v)} secret mono />
          </>
        )}

        {(itemType === 'pan' || itemType === 'aadhaar' || itemType === 'passport' || itemType === 'driving_license' || itemType === 'voter_id' || itemType === 'tax_id' || itemType === 'insurance' || itemType === 'identity' || itemType === 'address' || itemType === 'emergency_contact' || itemType === 'document') && (
          <>
            <FormInput id="u-fn" label="Full Name" value={fields.fullName ?? ''} onChange={(v) => setField('fullName', v)} />
            <FormInput id="u-idnum" label="Document / ID Number" value={fields.panNumber ?? fields.aadhaarNumber ?? fields.passportNumber ?? fields.documentNumber ?? ''} onChange={(v) => setField(itemType === 'aadhaar' ? 'aadhaarNumber' : itemType === 'passport' ? 'passportNumber' : 'panNumber', v)} mono />
            <FormInput id="u-dob" label="Date of Birth / Issue" value={fields.dateOfBirth ?? ''} onChange={(v) => setField('dateOfBirth', v)} placeholder="YYYY-MM-DD" />
          </>
        )}

        {itemType === 'secure_note' && (
          <div>
            <label className="ext-label" htmlFor="u-content">Secure Note</label>
            <textarea
              id="u-content"
              className="ext-textarea"
              style={{ minHeight: 150 }}
              value={fields.content ?? fields.notes ?? ''}
              onChange={(e) => setField('content', e.target.value)}
              placeholder="Write encrypted notes here…"
            />
          </div>
        )}

        {(itemType === 'api_key' || itemType === 'ssh_key' || itemType === 'wallet_seed' || itemType === 'private_key' || itemType === 'totp' || itemType === 'custom') && (
          <>
            <FormInput id="u-svc" label="Service / Network" value={fields.serviceName ?? fields.blockchain ?? ''} onChange={(v) => setField('serviceName', v)} />
            <div>
              <label className="ext-label" htmlFor="u-sec">Secret / Key / Seed Phrase</label>
              <textarea
                id="u-sec"
                className="ext-textarea mono"
                style={{ minHeight: 100 }}
                value={fields.apiKey ?? fields.privateKey ?? fields.seedPhrase ?? fields.secret ?? ''}
                onChange={(e) =>
                  setField(
                    itemType === 'ssh_key' || itemType === 'private_key'
                      ? 'privateKey'
                      : itemType === 'wallet_seed'
                        ? 'seedPhrase'
                        : itemType === 'totp'
                          ? 'secret'
                          : 'apiKey',
                    e.target.value
                  )
                }
                placeholder="Paste secret key or seed…"
              />
            </div>
          </>
        )}

        {itemType !== 'secure_note' && (
          <div>
            <label className="ext-label" htmlFor="u-notes">Notes (optional)</label>
            <textarea
              id="u-notes"
              className="ext-textarea"
              value={fields.notes ?? ''}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Additional notes or recovery hints…"
            />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button type="button" className="ext-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="ext-btn ext-btn-primary tactile-btn" disabled={saving}>
            <Save size={13} /> {saving ? 'Saving…' : 'Save Item'}
          </button>
        </div>
      </div>
    </form>
  );
}

function FormInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  secret,
  mono,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  secret?: boolean;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="ext-label" htmlFor={id}>{label}</label>
      <input
        id={id}
        type={secret ? 'password' : 'text'}
        className={`ext-input${mono ? ' mono' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={!mono && !secret}
      />
    </div>
  );
}
