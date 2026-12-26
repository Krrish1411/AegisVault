import { Sparkles } from 'lucide-react';
import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { CustomSelect } from '@/ui/primitives/CustomSelect';
import { BANK_ACCOUNT_TYPE_OPTIONS } from '../itemFormConfig';
import type { ItemFormSectionProps } from './LoginAndCardFields';

export function BankingAndPaymentFields({
  itemType,
  phase,
  payloadFields,
  updateField,
  isSaving,
  openGeneratorForField,
}: ItemFormSectionProps) {
  if (phase === 'required') {
    if (itemType === 'bank_account') {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">
                Bank Name <span className="text-danger">*</span>
              </label>
              <Input
                value={payloadFields.bankName ?? ''}
                onChange={(e) => updateField('bankName', e.target.value)}
                placeholder="e.g. HDFC Bank, SBI, Chase"
                disabled={isSaving}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">
                Account Number <span className="text-danger">*</span>
              </label>
              <Input
                value={payloadFields.accountNumber ?? ''}
                onChange={(e) => updateField('accountNumber', e.target.value)}
                placeholder="Full account number"
                inputMode="numeric"
                disabled={isSaving}
                className="font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              IFSC / Routing Code <span className="text-text-muted font-normal">(Optional)</span>
            </label>
            <Input
              value={payloadFields.ifscCode ?? ''}
              onChange={(e) => updateField('ifscCode', e.target.value)}
              onBlur={(e) => updateField('ifscCode', e.target.value.toUpperCase())}
              placeholder="e.g. HDFC0000128"
              disabled={isSaving}
              className="font-mono uppercase"
            />
          </div>
        </div>
      );
    }

    if (itemType === 'upi') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            UPI ID / VPA <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.upiId ?? ''}
            onChange={(e) => updateField('upiId', e.target.value)}
            onBlur={(e) => updateField('upiId', e.target.value.toLowerCase())}
            placeholder="username@okhdfcbank"
            disabled={isSaving}
            className="font-mono lowercase"
          />
        </div>
      );
    }

    if (itemType === 'upi_pin') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            UPI PIN <span className="text-danger">*</span>
          </label>
          <SecretInput
            value={payloadFields.upiPin ?? ''}
            onChange={(e) => updateField('upiPin', e.target.value.slice(0, 6))}
            placeholder="4 or 6 digit UPI PIN…"
            disabled={isSaving}
            allowCopy={false}
            maxLength={6}
          />
        </div>
      );
    }

    if (itemType === 'atm_pin') {
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-ink">
              ATM PIN <span className="text-danger">*</span>
            </label>
            <button
              type="button"
              onClick={() => openGeneratorForField('pin')}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate</span>
            </button>
          </div>
          <SecretInput
            value={payloadFields.pin ?? ''}
            onChange={(e) => updateField('pin', e.target.value.slice(0, 6))}
            placeholder="4–6 digit ATM PIN…"
            disabled={isSaving}
            allowCopy={false}
            maxLength={6}
          />
        </div>
      );
    }

    return null;
  }

  // Optional phase
  if (itemType === 'bank_account') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Account Holder</label>
            <Input
              value={payloadFields.accountHolderName ?? ''}
              onChange={(e) => updateField('accountHolderName', e.target.value)}
              placeholder="Legal name on account"
              disabled={isSaving}
            />
          </div>
          <CustomSelect
            label="Account Type"
            value={payloadFields.accountType ?? 'savings'}
            onChange={(val) => updateField('accountType', val)}
            options={BANK_ACCOUNT_TYPE_OPTIONS}
            disabled={isSaving}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Branch Name</label>
          <Input
            value={payloadFields.branchName ?? ''}
            onChange={(e) => updateField('branchName', e.target.value)}
            placeholder="Branch location"
            disabled={isSaving}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Customer ID / CIF</label>
            <Input
              value={payloadFields.customerId ?? ''}
              onChange={(e) => updateField('customerId', e.target.value)}
              placeholder="CIF or Customer ID"
              disabled={isSaving}
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">UPI ID / VPA</label>
            <Input
              value={payloadFields.upiId ?? ''}
              onChange={(e) => updateField('upiId', e.target.value)}
              onBlur={(e) => updateField('upiId', e.target.value.toLowerCase())}
              placeholder="name@okhdfcbank"
              disabled={isSaving}
              className="font-mono lowercase"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Net Banking User ID</label>
            <Input
              value={payloadFields.netBankingUserId ?? ''}
              onChange={(e) => updateField('netBankingUserId', e.target.value)}
              placeholder="NetBanking User ID"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold text-ink">Net Banking Password</label>
              <button
                type="button"
                onClick={() => openGeneratorForField('netBankingPassword')}
                className="text-xs font-semibold text-accent hover:underline cursor-pointer"
              >
                Generate
              </button>
            </div>
            <SecretInput
              value={payloadFields.netBankingPassword ?? ''}
              onChange={(e) => updateField('netBankingPassword', e.target.value)}
              placeholder="Net Banking password"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Profile Password</label>
            <SecretInput
              value={payloadFields.profilePassword ?? ''}
              onChange={(e) => updateField('profilePassword', e.target.value)}
              placeholder="Profile password"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Transaction Password</label>
            <SecretInput
              value={payloadFields.transactionPassword ?? ''}
              onChange={(e) => updateField('transactionPassword', e.target.value)}
              placeholder="Transaction password"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">MPIN</label>
            <SecretInput
              value={payloadFields.mpin ?? ''}
              onChange={(e) => updateField('mpin', e.target.value)}
              placeholder="Mobile PIN"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">ATM PIN</label>
            <SecretInput
              value={payloadFields.atmPin ?? ''}
              onChange={(e) => updateField('atmPin', e.target.value)}
              placeholder="ATM PIN"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">IBAN / SWIFT</label>
            <Input
              value={payloadFields.iban ?? ''}
              onChange={(e) => updateField('iban', e.target.value)}
              onBlur={(e) => updateField('iban', e.target.value.toUpperCase())}
              placeholder="IBAN / SWIFT BIC"
              disabled={isSaving}
              className="font-mono uppercase"
            />
          </div>
        </div>
      </div>
    );
  }

  if (itemType === 'upi') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Linked Bank Name</label>
          <Input
            value={payloadFields.linkedBank ?? ''}
            onChange={(e) => updateField('linkedBank', e.target.value)}
            placeholder="e.g. HDFC Bank"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">UPI PIN</label>
          <SecretInput
            value={payloadFields.upiPin ?? ''}
            onChange={(e) => updateField('upiPin', e.target.value.slice(0, 6))}
            placeholder="4–6 digit UPI PIN…"
            disabled={isSaving}
            allowCopy={false}
            maxLength={6}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'upi_pin' || itemType === 'atm_pin') {
    return (
      <div className="space-y-1.5">
        <label className="text-[13px] font-semibold text-ink">
          {itemType === 'upi_pin' ? 'UPI ID / Handle' : 'Card Reference / Bank'}
        </label>
        <Input
          value={
            itemType === 'upi_pin'
              ? (payloadFields.upiId ?? '')
              : (payloadFields.cardTitle ?? '')
          }
          onChange={(e) =>
            updateField(itemType === 'upi_pin' ? 'upiId' : 'cardTitle', e.target.value)
          }
          placeholder={itemType === 'upi_pin' ? 'user@bank' : 'e.g. ICICI Debit'}
          disabled={isSaving}
        />
      </div>
    );
  }

  return null;
}
