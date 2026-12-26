import { MapPin, Sparkles } from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { CustomSelect, type SelectOption } from '@/ui/primitives/CustomSelect';
import { formatPan } from '@/domain/cards/cardHelpers';
import { applyCaretPreservingFormat } from '@/lib/ui/caretInput';
import type { VaultItemEnvelope } from '@/domain/vault/types';
import {
  DOCUMENT_TYPE_OPTIONS,
  INSURANCE_TYPE_OPTIONS,
  TAX_ID_TYPE_OPTIONS,
} from '../itemFormConfig';
import type { ItemFormSectionProps } from './LoginAndCardFields';

interface IdentityAndDocumentFieldsProps extends ItemFormSectionProps {
  onGenerateBurnerPersona: () => void;
  linkItemOptions: readonly SelectOption[];
  existingItems: VaultItemEnvelope[];
}

export function IdentityAndDocumentFields({
  itemType,
  phase,
  payloadFields,
  updateField,
  isSaving,
  onGenerateBurnerPersona,
  linkItemOptions,
  existingItems,
}: IdentityAndDocumentFieldsProps) {
  if (phase === 'required') {
    if (itemType === 'address' || itemType === 'identity') {
      return (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface/60">
            <div className="space-y-0.5">
              <span className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-accent" />
                <span>Profile Type</span>
              </span>
              <p className="text-xs text-text-secondary">
                Official identity or disposable burner persona.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => updateField('profileType', 'real')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    (payloadFields.profileType ?? 'real') === 'real'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-text-secondary hover:text-ink'
                  }`}
                >
                  Real
                </button>
                <button
                  type="button"
                  onClick={() => updateField('profileType', 'temporary')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    payloadFields.profileType === 'temporary'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-text-secondary hover:text-ink'
                  }`}
                >
                  Burner
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onGenerateBurnerPersona}
                className="gap-1.5 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span>Generate Burner</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Full Name / Persona Name <span className="text-danger">*</span>
            </label>
            <Input
              value={payloadFields.fullName ?? ''}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="e.g. Krish Patel"
              disabled={isSaving}
            />
          </div>
        </div>
      );
    }

    if (itemType === 'pan') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            PAN Number (10 chars) <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.panNumber ?? ''}
            onChange={(e) =>
              applyCaretPreservingFormat(
                e,
                payloadFields.panNumber ?? '',
                formatPan,
                (next) => updateField('panNumber', next),
                /[a-zA-Z0-9]/
              )
            }
            placeholder="ABCDE1234F"
            disabled={isSaving}
            className="font-mono uppercase font-semibold"
            maxLength={10}
          />
        </div>
      );
    }

    if (itemType === 'aadhaar') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Aadhaar Number (12 digits) <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.aadhaarNumber ?? ''}
            onChange={(e) =>
              applyCaretPreservingFormat(
                e,
                payloadFields.aadhaarNumber ?? '',
                (raw) => raw.replace(/\D/g, '').slice(0, 12),
                (next) => updateField('aadhaarNumber', next)
              )
            }
            placeholder="12-digit Aadhaar number"
            inputMode="numeric"
            disabled={isSaving}
            className="font-mono tabular-nums"
            maxLength={12}
          />
        </div>
      );
    }

    if (itemType === 'passport') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Passport Number <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.passportNumber ?? ''}
            onChange={(e) => updateField('passportNumber', e.target.value)}
            onBlur={(e) => updateField('passportNumber', e.target.value.toUpperCase())}
            placeholder="Z1234567"
            disabled={isSaving}
            className="font-mono uppercase"
          />
        </div>
      );
    }

    if (itemType === 'driving_license') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Driving License Number <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.licenseNumber ?? ''}
            onChange={(e) => updateField('licenseNumber', e.target.value)}
            placeholder="DL-1420110012345"
            disabled={isSaving}
            className="font-mono uppercase"
          />
        </div>
      );
    }

    if (itemType === 'voter_id') {
      return (
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            Voter ID / EPIC Number <span className="text-danger">*</span>
          </label>
          <Input
            value={payloadFields.epicNumber ?? ''}
            onChange={(e) => updateField('epicNumber', e.target.value)}
            onBlur={(e) => updateField('epicNumber', e.target.value.toUpperCase())}
            placeholder="ABC1234567"
            disabled={isSaving}
            className="font-mono uppercase"
          />
        </div>
      );
    }

    if (itemType === 'tax_id') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CustomSelect
            label="Tax ID Type"
            value={payloadFields.taxIdType ?? 'tin'}
            onChange={(val) => updateField('taxIdType', val)}
            options={TAX_ID_TYPE_OPTIONS}
            disabled={isSaving}
          />
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Tax ID / SSN <span className="text-danger">*</span>
            </label>
            <Input
              value={payloadFields.taxIdNumber ?? ''}
              onChange={(e) => updateField('taxIdNumber', e.target.value)}
              placeholder="Taxpayer ID or SSN"
              disabled={isSaving}
              className="font-mono"
            />
          </div>
        </div>
      );
    }

    if (itemType === 'insurance') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Policy Number <span className="text-danger">*</span>
            </label>
            <Input
              value={payloadFields.policyNumber ?? ''}
              onChange={(e) => updateField('policyNumber', e.target.value)}
              placeholder="POL-123456"
              disabled={isSaving}
            />
          </div>
          <CustomSelect
            label="Policy Type"
            value={payloadFields.policyType ?? 'health'}
            onChange={(val) => updateField('policyType', val)}
            options={INSURANCE_TYPE_OPTIONS}
            disabled={isSaving}
          />
        </div>
      );
    }

    if (itemType === 'emergency_contact') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Contact Name <span className="text-danger">*</span>
            </label>
            <Input
              value={payloadFields.contactName ?? ''}
              onChange={(e) => updateField('contactName', e.target.value)}
              placeholder="Full name"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Primary Phone <span className="text-danger">*</span>
            </label>
            <Input
              value={payloadFields.primaryPhone ?? ''}
              onChange={(e) => updateField('primaryPhone', e.target.value)}
              placeholder="+91 9876543210"
              disabled={isSaving}
            />
          </div>
        </div>
      );
    }

    if (itemType === 'document') {
      return (
        <CustomSelect
          label="Document Type"
          value={payloadFields.documentType ?? 'cancelled_cheque'}
          onChange={(val) => updateField('documentType', val)}
          options={DOCUMENT_TYPE_OPTIONS}
          disabled={isSaving}
        />
      );
    }

    return null;
  }

  // Optional phase
  if (itemType === 'address' || itemType === 'identity') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Company</label>
            <Input
              value={payloadFields.company ?? ''}
              onChange={(e) => updateField('company', e.target.value)}
              placeholder="Optional organization"
              disabled={isSaving}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Date of Birth</label>
            <Input
              type="date"
              value={payloadFields.dateOfBirth ?? ''}
              onChange={(e) => updateField('dateOfBirth', e.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Address Line 1</label>
          <Input
            value={payloadFields.addressLine1 ?? payloadFields.address ?? ''}
            onChange={(e) => updateField('addressLine1', e.target.value)}
            placeholder="Street / Building"
            disabled={isSaving}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Input
            value={payloadFields.city ?? ''}
            onChange={(e) => updateField('city', e.target.value)}
            placeholder="City"
            disabled={isSaving}
          />
          <Input
            value={payloadFields.state ?? ''}
            onChange={(e) => updateField('state', e.target.value)}
            placeholder="State"
            disabled={isSaving}
          />
          <Input
            value={payloadFields.postalCode ?? ''}
            onChange={(e) => updateField('postalCode', e.target.value)}
            placeholder="Postal Code"
            disabled={isSaving}
            className="font-mono"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Input
            value={payloadFields.country ?? ''}
            onChange={(e) => updateField('country', e.target.value)}
            placeholder="Country"
            disabled={isSaving}
          />
          <Input
            value={payloadFields.phone ?? ''}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="Phone"
            disabled={isSaving}
            className="font-mono"
          />
          <Input
            value={payloadFields.email ?? ''}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="Email"
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'pan') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Full Name</label>
          <Input
            value={payloadFields.fullName ?? ''}
            onChange={(e) => updateField('fullName', e.target.value)}
            placeholder="As printed on PAN"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Father&apos;s Name</label>
          <Input
            value={payloadFields.fatherName ?? ''}
            onChange={(e) => updateField('fatherName', e.target.value)}
            placeholder="Father's name"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Date of Birth</label>
          <Input
            type="date"
            value={payloadFields.dateOfBirth ?? ''}
            onChange={(e) => updateField('dateOfBirth', e.target.value)}
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  if (itemType === 'aadhaar') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Full Name</label>
          <Input
            value={payloadFields.fullName ?? ''}
            onChange={(e) => updateField('fullName', e.target.value)}
            placeholder="As on Aadhaar"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Date of Birth</label>
          <Input
            type="date"
            value={payloadFields.dateOfBirth ?? ''}
            onChange={(e) => updateField('dateOfBirth', e.target.value)}
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Linked Phone</label>
          <Input
            value={payloadFields.registeredPhone ?? ''}
            onChange={(e) => updateField('registeredPhone', e.target.value)}
            placeholder="+91 9876543210"
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  if (
    itemType === 'passport' ||
    itemType === 'driving_license' ||
    itemType === 'voter_id' ||
    itemType === 'tax_id'
  ) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">Full / Legal Name</label>
          <Input
            value={payloadFields.fullName ?? payloadFields.legalName ?? ''}
            onChange={(e) =>
              updateField(itemType === 'tax_id' ? 'legalName' : 'fullName', e.target.value)
            }
            placeholder="Holder name"
            disabled={isSaving}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-semibold text-ink">
            {itemType === 'voter_id'
              ? 'Constituency / State'
              : itemType === 'driving_license'
                ? 'Issuing Authority (RTO)'
                : 'Country / Place of Issue'}
          </label>
          <Input
            value={
              itemType === 'voter_id'
                ? (payloadFields.constituency ?? '')
                : itemType === 'driving_license'
                  ? (payloadFields.issuingAuthority ?? '')
                  : (payloadFields.country ?? payloadFields.placeOfIssue ?? '')
            }
            onChange={(e) =>
              updateField(
                itemType === 'voter_id'
                  ? 'constituency'
                  : itemType === 'driving_license'
                    ? 'issuingAuthority'
                    : 'country',
                e.target.value
              )
            }
            placeholder="Issuer / Jurisdiction"
            disabled={isSaving}
          />
        </div>
        {(itemType === 'passport' || itemType === 'driving_license') && (
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Expiry Date</label>
            <Input
              type="date"
              value={payloadFields.expiryDate ?? ''}
              onChange={(e) => updateField('expiryDate', e.target.value)}
              disabled={isSaving}
            />
          </div>
        )}
      </div>
    );
  }

  if (itemType === 'insurance') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Input
          value={payloadFields.insurerName ?? ''}
          onChange={(e) => updateField('insurerName', e.target.value)}
          placeholder="Insurer (e.g. HDFC ERGO)"
          disabled={isSaving}
        />
        <Input
          value={payloadFields.sumInsured ?? ''}
          onChange={(e) => updateField('sumInsured', e.target.value)}
          placeholder="Sum Insured"
          disabled={isSaving}
        />
        <Input
          value={payloadFields.emergencyContact ?? ''}
          onChange={(e) => updateField('emergencyContact', e.target.value)}
          placeholder="TPA Phone"
          disabled={isSaving}
        />
      </div>
    );
  }

  if (itemType === 'emergency_contact') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          value={payloadFields.relationship ?? ''}
          onChange={(e) => updateField('relationship', e.target.value)}
          placeholder="Relationship (Spouse, Parent…)"
          disabled={isSaving}
        />
        <Input
          value={payloadFields.email ?? ''}
          onChange={(e) => updateField('email', e.target.value)}
          placeholder="Contact Email"
          disabled={isSaving}
        />
      </div>
    );
  }

  if (itemType === 'document') {
    return (
      <div className="space-y-3">
        <CustomSelect
          label="Link to Bank Account, Login, or Wallet"
          value={payloadFields.linkedItemId ?? ''}
          onChange={(val) => {
            updateField('linkedItemId', val);
            const matched = existingItems.find((i) => i.id === val);
            updateField('linkedItemTitle', matched?.title ?? '');
            updateField('linkedItemType', matched?.type ?? '');
          }}
          options={linkItemOptions}
          searchable
          disabled={isSaving}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            value={payloadFields.description ?? ''}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Remarks (e.g. Cancelled cheque for mandate)"
            disabled={isSaving}
          />
          <Input
            value={payloadFields.referenceNumber ?? ''}
            onChange={(e) => updateField('referenceNumber', e.target.value)}
            placeholder="Cheque No. or Document ID"
            disabled={isSaving}
          />
        </div>
      </div>
    );
  }

  return null;
}
