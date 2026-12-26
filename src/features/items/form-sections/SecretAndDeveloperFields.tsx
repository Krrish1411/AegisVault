import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { CustomSelect } from '@/ui/primitives/CustomSelect';
import { applyCaretPreservingFormat } from '@/lib/ui/caretInput';
import {
  PRIVATE_KEY_TYPE_OPTIONS,
  TOTP_ALGORITHM_OPTIONS,
  TOTP_DIGITS_OPTIONS,
  WALLET_CHAIN_OPTIONS,
} from '../itemFormConfig';
import type { ItemFormSectionProps } from './LoginAndCardFields';

export function SecretAndDeveloperFields({
  itemType,
  phase,
  payloadFields,
  updateField,
  isSaving,
  inputClass,
}: ItemFormSectionProps) {
  if (phase === 'required') {
    if (itemType === 'secure_note') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Secure Note Content <span className="text-danger">*</span>
          </label>
          <textarea
            value={payloadFields.content ?? ''}
            onChange={(e) => updateField('content', e.target.value)}
            placeholder="Write encrypted text or Markdown…"
            rows={4}
            disabled={isSaving}
            className={inputClass}
          />
        </div>
      );
    }

    if (itemType === 'totp') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Base32 Secret Key <span className="text-danger">*</span>
          </label>
          <SecretInput
            value={payloadFields.secret ?? ''}
            onChange={(e) =>
              applyCaretPreservingFormat(
                e,
                payloadFields.secret ?? '',
                (raw) => raw.toUpperCase().replace(/\s/g, ''),
                (next) => updateField('secret', next),
                /[A-Za-z0-9=]/
              )
            }
            placeholder="JBSWY3DPEHPK3PXP"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
      );
    }

    if (itemType === 'wallet_seed') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            BIP39 Seed Phrase (12–24 words) <span className="text-danger">*</span>
          </label>
          <textarea
            value={payloadFields.seedPhrase ?? ''}
            onChange={(e) => updateField('seedPhrase', e.target.value)}
            onBlur={(e) => updateField('seedPhrase', e.target.value.toLowerCase())}
            placeholder="word1 word2 word3…"
            rows={3}
            disabled={isSaving}
            className={`${inputClass} font-mono lowercase`}
          />
        </div>
      );
    }

    if (itemType === 'private_key') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Cryptographic Private Key <span className="text-danger">*</span>
          </label>
          <SecretInput
            value={payloadFields.privateKey ?? ''}
            onChange={(e) => updateField('privateKey', e.target.value)}
            placeholder="0x… or hex / WIF private key"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
      );
    }

    if (itemType === 'api_key') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            API Key <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.apiKey ?? ''}
            onChange={(e) => updateField('apiKey', e.target.value)}
            placeholder="sk-…"
            disabled={isSaving}
            className="font-mono"
          />
        </div>
      );
    }

    if (itemType === 'ssh_key') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            SSH Private Key (PEM) <span className="text-danger">*</span>
          </label>
          <textarea
            value={payloadFields.privateKey ?? ''}
            onChange={(e) => updateField('privateKey', e.target.value)}
            placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
            rows={3}
            disabled={isSaving}
            className={`${inputClass} font-mono`}
          />
        </div>
      );
    }

    return null;
  }

  // Optional phase
  if (itemType === 'totp') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            value={payloadFields.issuer ?? ''}
            onChange={(e) => updateField('issuer', e.target.value)}
            placeholder="Issuer / Service"
            disabled={isSaving}
          />
          <Input
            value={payloadFields.account ?? ''}
            onChange={(e) => updateField('account', e.target.value)}
            placeholder="Account Email"
            disabled={isSaving}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <CustomSelect
            label="Algorithm"
            value={payloadFields.algorithm ?? 'SHA1'}
            onChange={(val) => updateField('algorithm', val)}
            options={TOTP_ALGORITHM_OPTIONS}
            disabled={isSaving}
          />
          <CustomSelect
            label="Digits"
            value={payloadFields.digits ?? '6'}
            onChange={(val) => updateField('digits', val)}
            options={TOTP_DIGITS_OPTIONS}
            disabled={isSaving}
          />
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Period (Sec)</label>
            <Input
              type="number"
              value={payloadFields.period ?? '30'}
              onChange={(e) => updateField('period', e.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>
      </div>
    );
  }

  if (itemType === 'wallet_seed') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CustomSelect
            label="Blockchain / Network"
            value={payloadFields.blockchain ?? 'ethereum'}
            onChange={(val) => updateField('blockchain', val)}
            options={WALLET_CHAIN_OPTIONS}
            disabled={isSaving}
          />
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">25th Word Passphrase</label>
            <SecretInput
              value={payloadFields.passphrase ?? ''}
              onChange={(e) => updateField('passphrase', e.target.value)}
              placeholder="Optional BIP39 passphrase"
              disabled={isSaving}
              allowCopy={false}
            />
          </div>
        </div>
        <Input
          value={payloadFields.primaryAddress ?? ''}
          onChange={(e) => updateField('primaryAddress', e.target.value)}
          placeholder="Primary Public Address (0x… or bc1q…)"
          disabled={isSaving}
          className="font-mono"
        />
      </div>
    );
  }

  if (itemType === 'private_key') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <CustomSelect
          label="Key Algorithm"
          value={payloadFields.keyType ?? 'ethereum'}
          onChange={(val) => updateField('keyType', val)}
          options={PRIVATE_KEY_TYPE_OPTIONS}
          disabled={isSaving}
        />
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Public Address</label>
          <Input
            value={payloadFields.publicKeyOrAddress ?? ''}
            onChange={(e) => updateField('publicKeyOrAddress', e.target.value)}
            placeholder="Public key or address"
            disabled={isSaving}
            className="font-mono"
          />
        </div>
      </div>
    );
  }

  if (itemType === 'api_key') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">API Secret</label>
          <SecretInput
            value={payloadFields.apiSecret ?? ''}
            onChange={(e) => updateField('apiSecret', e.target.value)}
            placeholder="API Secret…"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Endpoint / Service</label>
          <Input
            value={payloadFields.endpoint ?? ''}
            onChange={(e) => updateField('endpoint', e.target.value)}
            placeholder="https://api.example.com"
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'ssh_key') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">SSH Public Key</label>
          <Input
            value={payloadFields.publicKey ?? ''}
            onChange={(e) => updateField('publicKey', e.target.value)}
            placeholder="ssh-ed25519 AAAAC3…"
            disabled={isSaving}
            className="font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Key Passphrase</label>
          <SecretInput
            value={payloadFields.passphrase ?? ''}
            onChange={(e) => updateField('passphrase', e.target.value)}
            placeholder="Optional key passphrase"
            disabled={isSaving}
            allowCopy={false}
          />
        </div>
      </div>
    );
  }

  return null;
}
