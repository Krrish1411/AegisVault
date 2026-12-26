import { Sparkles } from 'lucide-react';
import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { detectCardIssuer, formatCardNumber } from '@/domain/cards/cardHelpers';
import { applyCaretPreservingFormat } from '@/lib/ui/caretInput';
import type { VaultItemType } from '@/domain/vault/types';

export interface ItemFormSectionProps {
  itemType: VaultItemType;
  phase: 'required' | 'optional';
  payloadFields: Record<string, string>;
  updateField: (key: string, value: string) => void;
  isSaving: boolean;
  inputClass: string;
  openGeneratorForField: (fieldName: string) => void;
}

export function LoginAndCardFields({
  itemType,
  phase,
  payloadFields,
  updateField,
  isSaving,
  openGeneratorForField,
}: ItemFormSectionProps) {
  if (phase === 'required') {
    if (
      itemType === 'login' ||
      itemType === 'email' ||
      itemType === 'application' ||
      itemType === 'bank_login'
    ) {
      return (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              {itemType === 'email' ? 'Email / Username' : 'Username / User ID'}
            </label>
            <Input
              value={payloadFields.username ?? ''}
              onChange={(e) => updateField('username', e.target.value)}
              placeholder="user@example.com or Customer ID"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold text-ink">
                Password <span className="text-danger">*</span>
              </label>
              <button
                type="button"
                onClick={() => openGeneratorForField('password')}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <SecretInput
              value={payloadFields.password ?? ''}
              onChange={(e) => updateField('password', e.target.value)}
              placeholder="Enter password…"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              2FA / Authenticator Key <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <Input
              value={payloadFields.totpSecret ?? ''}
              onChange={(e) => updateField('totpSecret', e.target.value)}
              placeholder="Base32 key (e.g. JBSWY3DPEHPK3PXP) or otpauth:// URI"
              disabled={isSaving}
              className="font-mono text-[13px]"
            />
          </div>
        </div>
      );
    }

    if (itemType === 'bank_profile') {
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-ink">
              Profile Password <span className="text-danger">*</span>
            </label>
            <button
              type="button"
              onClick={() => openGeneratorForField('profilePassword')}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate</span>
            </button>
          </div>
          <SecretInput
            value={payloadFields.profilePassword ?? ''}
            onChange={(e) => updateField('profilePassword', e.target.value)}
            placeholder="Enter banking profile password…"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
      );
    }

    if (itemType === 'credit_card' || itemType === 'debit_card') {
      return (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold text-ink">
                Card Number <span className="text-danger">*</span>
              </label>
              {payloadFields.cardNumber && (
                <span className="text-xs font-mono text-accent font-semibold uppercase">
                  {detectCardIssuer(payloadFields.cardNumber)}
                </span>
              )}
            </div>
            <Input
              value={payloadFields.cardNumber ?? ''}
              onChange={(e) =>
                applyCaretPreservingFormat(
                  e,
                  payloadFields.cardNumber ?? '',
                  formatCardNumber,
                  (next) => updateField('cardNumber', next)
                )
              }
              placeholder="4111 2222 3333 4444"
              inputMode="numeric"
              disabled={isSaving}
              className="font-mono tabular-nums"
              maxLength={23}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">
                Exp Month <span className="text-text-muted font-normal">(Opt.)</span>
              </label>
              <Input
                value={payloadFields.expiryMonth ?? ''}
                onChange={(e) => updateField('expiryMonth', e.target.value.slice(0, 2))}
                placeholder="MM"
                inputMode="numeric"
                disabled={isSaving}
                className="font-mono tabular-nums"
                maxLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">
                Exp Year <span className="text-text-muted font-normal">(Opt.)</span>
              </label>
              <Input
                value={payloadFields.expiryYear ?? ''}
                onChange={(e) => updateField('expiryYear', e.target.value.slice(0, 4))}
                placeholder="YYYY"
                inputMode="numeric"
                disabled={isSaving}
                className="font-mono tabular-nums"
                maxLength={4}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">
                CVV / CVC <span className="text-text-muted font-normal">(Opt.)</span>
              </label>
              <SecretInput
                value={payloadFields.cvv ?? ''}
                onChange={(e) => updateField('cvv', e.target.value.slice(0, 4))}
                placeholder="123"
                disabled={isSaving}
                allowCopy={false}
                maxLength={4}
              />
            </div>
          </div>
        </div>
      );
    }

    return null;
  }

  // Optional phase
  if (
    itemType === 'login' ||
    itemType === 'email' ||
    itemType === 'application' ||
    itemType === 'bank_login'
  ) {
    return (
      <div className="space-y-3">
        {itemType === 'bank_login' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">Bank Name</label>
              <Input
                value={payloadFields.bankName ?? ''}
                onChange={(e) => updateField('bankName', e.target.value)}
                placeholder="e.g. HDFC Bank, SBI"
                disabled={isSaving}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-semibold text-ink">
                  Transaction Password / PIN
                </label>
                <button
                  type="button"
                  onClick={() => openGeneratorForField('transactionPassword')}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate</span>
                </button>
              </div>
              <SecretInput
                value={payloadFields.transactionPassword ?? ''}
                onChange={(e) => updateField('transactionPassword', e.target.value)}
                placeholder="Secondary transaction PIN/password…"
                disabled={isSaving}
                allowCopy={false}
              />
            </div>
          </>
        )}
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Portal / Website URL</label>
          <Input
            value={payloadFields.loginUrl ?? payloadFields.urls ?? ''}
            onChange={(e) =>
              updateField(itemType === 'bank_login' ? 'loginUrl' : 'urls', e.target.value)
            }
            placeholder="https://…"
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'bank_profile') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Bank Name</label>
          <Input
            value={payloadFields.bankName ?? ''}
            onChange={(e) => updateField('bankName', e.target.value)}
            placeholder="e.g. SBI"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">User ID</label>
          <Input
            value={payloadFields.userId ?? ''}
            onChange={(e) => updateField('userId', e.target.value)}
            placeholder="NetBanking User ID"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-[13px] font-semibold text-ink">Transaction PIN</label>
          <SecretInput
            value={payloadFields.transactionPin ?? ''}
            onChange={(e) => updateField('transactionPin', e.target.value)}
            placeholder="Optional transaction PIN…"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'credit_card' || itemType === 'debit_card') {
    return (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Cardholder Name</label>
          <Input
            value={payloadFields.cardholderName ?? ''}
            onChange={(e) => updateField('cardholderName', e.target.value)}
            placeholder="NAME AS PRINTED ON CARD"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-ink">Card / ATM PIN</label>
            <button
              type="button"
              onClick={() => openGeneratorForField('pin')}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate PIN</span>
            </button>
          </div>
          <SecretInput
            value={payloadFields.pin ?? ''}
            onChange={(e) => updateField('pin', e.target.value.slice(0, 6))}
            placeholder="4–6 digit PIN…"
            disabled={isSaving}
            allowCopy={false}
            maxLength={6}
          />
        </div>
      </div>
    );
  }

  return null;
}
