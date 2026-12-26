import * as React from 'react';
import { generateSecureId } from '@/lib/security/ids';
import {
  Star,
  Lock,
  ChevronDown,
  Building2,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
} from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { CustomSelect, type SelectOption } from '@/ui/primitives/CustomSelect';
import { GeneratorModal } from '@/features/generator/GeneratorModal';
import { generateBurnerPersona } from '@/domain/generator/burnerPersonaGenerator';
import type {
  VaultItemEnvelope,
  VaultItemType,
  PasswordHistoryEntry,
  MpinHistoryEntry,
  CustomField,
} from '@/domain/vault/types';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';
import {
  BANK_ACCOUNT_TYPE_OPTIONS,
  BANK_LINKABLE_TYPES,
  ITEM_TYPE_SELECT_OPTIONS,
  validateItemRequiredFields,
} from './itemFormConfig';
import { LoginAndCardFields } from './form-sections/LoginAndCardFields';
import { BankingAndPaymentFields } from './form-sections/BankingAndPaymentFields';
import { IdentityAndDocumentFields } from './form-sections/IdentityAndDocumentFields';
import { SecretAndDeveloperFields } from './form-sections/SecretAndDeveloperFields';

export interface AddEditItemModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: VaultItemType;
  initialPayload?: Record<string, string> | undefined;
  editingItem?: VaultItemEnvelope | null;
  onSaved: () => void;
}

const UPPERCASE_SAVE_KEYS = new Set([
  'ifscCode',
  'iban',
  'panNumber',
  'passportNumber',
  'epicNumber',
  'secret',
]);
const LOWERCASE_SAVE_KEYS = new Set(['upiId', 'seedPhrase']);

const IGNORED_OPTIONAL_KEYS = new Set([
  'password', 'profilePassword', 'cardNumber', 'bankName', 'accountNumber',
  'upiId', 'upiPin', 'pin', 'fullName', 'panNumber', 'aadhaarNumber',
  'passportNumber', 'licenseNumber', 'epicNumber', 'taxIdNumber', 'policyNumber',
  'contactName', 'primaryPhone', 'content', 'secret', 'seedPhrase', 'privateKey', 'apiKey',
]);

export function AddEditItemModal({
  open,
  onOpenChange,
  defaultType = 'login',
  initialPayload,
  editingItem,
  onSaved,
}: AddEditItemModalProps) {
  const [itemType, setItemType] = React.useState<VaultItemType>(defaultType);
  const [title, setTitle] = React.useState('');
  const [favorite, setFavorite] = React.useState(false);
  const [payloadFields, setPayloadFields] = React.useState<Record<string, string>>({});
  const [customFields, setCustomFields] = React.useState<CustomField[]>([]);
  const [showOptional, setShowOptional] = React.useState(false);
  const [showGeneratorModal, setShowGeneratorModal] = React.useState(false);
  const [targetSecretField, setTargetSecretField] = React.useState<string>('password');
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>();

  // Quick Add Bank Account Inline Modal State
  const [showQuickBankModal, setShowQuickBankModal] = React.useState(false);
  const [quickBankTitle, setQuickBankTitle] = React.useState('');
  const [quickBankName, setQuickBankName] = React.useState('');
  const [quickBankHolder, setQuickBankHolder] = React.useState('');
  const [quickBankAccountNo, setQuickBankAccountNo] = React.useState('');
  const [quickBankIfsc, setQuickBankIfsc] = React.useState('');
  const [quickBankType, setQuickBankType] = React.useState('savings');
  const [quickBankError, setQuickBankError] = React.useState<string | undefined>();
  const [isSavingQuickBank, setIsSavingQuickBank] = React.useState(false);

  const activeVaultId = useUiStore((s) => s.activeVaultId);
  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const bumpVaultRevision = useUiStore((s) => s.bumpVaultRevision);
  const addToast = useUiStore((s) => s.addToast);

  const openGeneratorForField = (fieldName: string) => {
    setTargetSecretField(fieldName);
    setShowGeneratorModal(true);
  };

  React.useEffect(() => {
    if (editingItem) {
      setItemType(editingItem.type);
      setTitle(editingItem.title);
      setFavorite(editingItem.favorite);
      const rawPayload = (editingItem.payload ?? {}) as Record<string, unknown>;
      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawPayload)) {
        if (typeof v === 'string') normalized[k] = v;
        else if (typeof v === 'number') normalized[k] = String(v);
        else if (Array.isArray(v) && v.every((x) => typeof x === 'string')) normalized[k] = v.join(', ');
      }
      setPayloadFields(normalized);
      setCustomFields([...(editingItem.customFields ?? [])]);
      setShowOptional(true);
    } else {
      setItemType(defaultType);
      setTitle('');
      setFavorite(false);
      setPayloadFields(initialPayload ? { ...initialPayload } : {});
      setCustomFields([]);
      setShowOptional(false);
    }
    setError(undefined);
  }, [editingItem, defaultType, initialPayload, open]);

  const existingItems = React.useMemo(() => {
    if (!open) return [];
    const domain = appVaultService.getDecryptedVault();
    if (!domain) return [];
    return domain.items.filter((i) => !editingItem || i.id !== editingItem.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingItem, open, vaultRevision]);

  const bankAccountOptions: readonly SelectOption[] = React.useMemo(() => {
    const accounts = existingItems.filter((i) => i.type === 'bank_account' && !i.archived);
    return [
      { value: '', label: 'None (No Linked Bank Account)' },
      ...accounts.map((acc) => {
        const p = (acc.payload ?? {}) as Record<string, string>;
        const last4 = p.accountNumber ? ` •••• ${p.accountNumber.slice(-4)}` : '';
        return {
          value: acc.id,
          label: acc.title,
          description: `${p.bankName || 'Bank Account'}${last4}`,
          icon: <Building2 className="h-3.5 w-3.5 text-accent" />,
        };
      }),
    ];
  }, [existingItems]);

  const linkItemOptions: readonly SelectOption[] = React.useMemo(() => [
    { value: '', label: 'None (Standalone Document / Item)' },
    ...existingItems.map((i) => ({ value: i.id, label: `${i.title} (${i.type.replace(/_/g, ' ')})` })),
  ], [existingItems]);

  const updateField = (key: string, value: string) => {
    setPayloadFields((prev) => ({ ...prev, [key]: value }));
    if (error) setError(undefined);
  };

  const handleLinkedBankSelect = (bankId: string) => {
    updateField('linkedBankAccountId', bankId);
    const matched = existingItems.find((i) => i.id === bankId);
    if (matched) {
      const bp = (matched.payload ?? {}) as Record<string, string>;
      setPayloadFields((prev) => ({
        ...prev,
        linkedBankAccountId: bankId,
        linkedBankAccountTitle: matched.title,
        ...(bp.bankName && !prev.bankName ? { bankName: bp.bankName } : {}),
        ...(bp.bankName && !prev.linkedBank ? { linkedBank: bp.bankName } : {}),
      }));
    } else {
      setPayloadFields((prev) => ({ ...prev, linkedBankAccountId: '', linkedBankAccountTitle: '' }));
    }
  };

  const handleQuickSaveBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBankName.trim() || !quickBankAccountNo.trim()) {
      setQuickBankError('Bank Name and Account Number are required.');
      return;
    }
    setIsSavingQuickBank(true);
    setQuickBankError(undefined);
    try {
      const now = new Date().toISOString();
      const resolvedTitle = quickBankTitle.trim() || `${quickBankName.trim()} (${quickBankAccountNo.trim().slice(-4)})`;
      const newBank: VaultItemEnvelope = {
        id: generateSecureId('item'),
        type: 'bank_account',
        title: resolvedTitle,
        favorite: false,
        archived: false,
        vaultId: activeVaultId !== 'all' ? activeVaultId : 'vault-personal',
        createdAt: now,
        updatedAt: now,
        payload: {
          bankName: quickBankName.trim(),
          accountHolderName: quickBankHolder.trim(),
          accountNumber: quickBankAccountNo.trim(),
          ifscCode: quickBankIfsc.trim().toUpperCase(),
          accountType: quickBankType,
        },
      };
      await appVaultService.saveItem(newBank);
      bumpVaultRevision();
      setPayloadFields((prev) => ({
        ...prev,
        linkedBankAccountId: newBank.id,
        linkedBankAccountTitle: newBank.title,
        ...(quickBankName.trim() && !prev.bankName ? { bankName: quickBankName.trim() } : {}),
        ...(quickBankName.trim() && !prev.linkedBank ? { linkedBank: quickBankName.trim() } : {}),
      }));
      addToast({ title: 'Bank Account Added & Linked', description: `"${resolvedTitle}" is ready and linked.`, variant: 'success' });
      setQuickBankTitle('');
      setQuickBankName('');
      setQuickBankHolder('');
      setQuickBankAccountNo('');
      setQuickBankIfsc('');
      setQuickBankType('savings');
      setShowQuickBankModal(false);
    } catch (err) {
      setQuickBankError(err instanceof Error ? err.message : 'Failed to create bank account');
    } finally {
      setIsSavingQuickBank(false);
    }
  };

  const handleGenerateBurnerPersona = () => {
    const burner = generateBurnerPersona();
    if (!title) setTitle(burner.title);
    setPayloadFields((prev) => ({
      ...prev,
      profileType: 'temporary',
      fullName: burner.fullName ?? '',
      company: burner.company ?? '',
      addressLine1: burner.addressLine1 ?? '',
      addressLine2: burner.addressLine2 ?? '',
      city: burner.city ?? '',
      state: burner.state ?? '',
      postalCode: burner.postalCode ?? '',
      country: burner.country ?? '',
      phone: burner.phone ?? '',
      email: burner.email ?? '',
      purpose: burner.purpose ?? '',
      notes: burner.notes ?? '',
    }));
    addToast({ title: 'Burner Persona Generated', description: `Created disposable persona for ${burner.fullName} (${burner.city}).`, variant: 'default' });
  };

  const addCustomField = () => {
    setCustomFields((prev) => [...prev, { id: generateSecureId('cf'), label: '', type: 'text', value: '' }]);
    setShowOptional(true);
  };

  const moveCustomField = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= customFields.length) return;
    setCustomFields((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const updateCustomField = (index: number, patch: Partial<CustomField>) => {
    setCustomFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const removeCustomField = (index: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateItemRequiredFields(itemType, title, payloadFields);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setIsSaving(true);
    setError(undefined);
    try {
      const now = new Date().toISOString();
      const cleanedPayload: Record<string, unknown> = {};
      for (const [k, rawVal] of Object.entries(payloadFields)) {
        let val = rawVal.trim();
        if (UPPERCASE_SAVE_KEYS.has(k)) val = val.toUpperCase();
        if (LOWERCASE_SAVE_KEYS.has(k)) val = val.toLowerCase();
        if (val !== '') cleanedPayload[k] = val;
      }
      if (itemType === 'totp' && cleanedPayload.period) {
        const parsedPeriod = Number(cleanedPayload.period);
        cleanedPayload.period = Number.isFinite(parsedPeriod) && parsedPeriod > 0 ? parsedPeriod : 30;
      }
      if (itemType === 'totp' && cleanedPayload.digits) {
        cleanedPayload.digits = cleanedPayload.digits === '8' ? 8 : 6;
      }

      let history: PasswordHistoryEntry[] = [...(editingItem?.passwordHistory ?? [])];
      if (editingItem && payloadFields.password) {
        const oldPayload = editingItem.payload as Record<string, string>;
        if (oldPayload.password && oldPayload.password !== payloadFields.password) {
          history = [{ id: generateSecureId('hist'), password: oldPayload.password, archivedAt: now }, ...history].slice(0, 10);
        }
      }

      let mpinHistory: MpinHistoryEntry[] = [
        ...(((editingItem?.payload as Record<string, unknown>)?.mpinHistory as MpinHistoryEntry[]) ?? []),
      ];
      if (editingItem && itemType === 'bank_account' && payloadFields.mpin) {
        const oldPayload = editingItem.payload as Record<string, unknown>;
        if (oldPayload.mpin && oldPayload.mpin !== payloadFields.mpin) {
          mpinHistory = [{ id: generateSecureId('mpin'), pin: String(oldPayload.mpin), archivedAt: now }, ...mpinHistory].slice(0, 10);
        }
      }

      const validCustomFields = customFields
        .filter((cf) => cf.label.trim() || cf.value.trim())
        .map((cf) => ({ ...cf, label: cf.label.trim() || 'Field' }));

      const item: VaultItemEnvelope = {
        id: editingItem?.id ?? generateSecureId('item'),
        type: itemType,
        title: title.trim(),
        favorite,
        archived: editingItem?.archived ?? false,
        vaultId: editingItem?.vaultId ?? (activeVaultId !== 'all' ? activeVaultId : 'vault-personal'),
        createdAt: editingItem?.createdAt ?? now,
        updatedAt: now,
        attachmentIds: editingItem?.attachmentIds,
        linkedItemIds: editingItem?.linkedItemIds,
        ...(editingItem?.sortOrder !== undefined ? { sortOrder: editingItem.sortOrder } : {}),
        ...(validCustomFields.length > 0 ? { customFields: validCustomFields } : {}),
        payload: { ...cleanedPayload, ...(mpinHistory.length > 0 ? { mpinHistory } : {}) },
        ...(history.length > 0 ? { passwordHistory: history } : {}),
      };

      await appVaultService.saveItem(item);
      const linkTargets = [payloadFields.linkedItemId, payloadFields.linkedBankAccountId].filter((id): id is string => Boolean(id));
      for (const targetId of linkTargets) {
        await appVaultService.linkItemToItem(item.id, targetId);
      }

      addToast({ title: editingItem ? 'Item Updated' : 'Item Saved', description: `"${title.trim()}" encrypted with XChaCha20-Poly1305.`, variant: 'success' });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setIsSaving(false);
    }
  };

  const optionalFilledCount = React.useMemo(() => {
    const payloadCount = Object.entries(payloadFields).filter(([k, v]) => !IGNORED_OPTIONAL_KEYS.has(k) && v.trim().length > 0).length;
    return payloadCount + customFields.filter((cf) => cf.label.trim() || cf.value.trim()).length;
  }, [payloadFields, customFields]);

  const inputClass =
    'flex w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50';

  const sharedSectionProps = {
    itemType,
    payloadFields,
    updateField,
    isSaving,
    inputClass,
    openGeneratorForField,
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title={editingItem ? `Edit ${title || 'Item'}` : 'Add Secure Item'}
        description="All fields are encrypted with 256-bit XChaCha20-Poly1305 locally before persistence."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4 pt-1">
          {!editingItem && (
            <CustomSelect
              label="Item Type"
              value={itemType}
              onChange={(val) => {
                setItemType(val as VaultItemType);
                setPayloadFields({});
                setError(undefined);
              }}
              options={ITEM_TYPE_SELECT_OPTIONS}
              searchable
              searchPlaceholder="Search all 29 vault types…"
            />
          )}

          {/* MANDATORY MINIMUM SECTION */}
          <div className="rounded-xl border border-border bg-background/70 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-accent font-mono">Required Information</span>
              <span className="text-xs text-text-secondary">* Mandatory minimum</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 space-y-1.5">
                <label htmlFor="item-title" className="text-[13px] font-semibold text-ink">
                  Title / Record Name <span className="text-danger">*</span>
                </label>
                <Input
                  id="item-title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(undefined);
                  }}
                  placeholder="e.g. HDFC Salary Account, Chase Sapphire, Passport…"
                  disabled={isSaving}
                  autoFocus
                  required
                />
              </div>

              <button
                type="button"
                onClick={() => setFavorite(!favorite)}
                title={favorite ? 'Remove from favorites' : 'Mark as favorite'}
                aria-label={favorite ? 'Remove from favorites' : 'Mark as favorite'}
                className={`mt-6 flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  favorite ? 'border-warning/50 bg-warning/10 text-warning' : 'border-border bg-surface text-text-secondary hover:text-ink'
                }`}
              >
                <Star className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            <LoginAndCardFields {...sharedSectionProps} phase="required" />
            <BankingAndPaymentFields {...sharedSectionProps} phase="required" />
            <IdentityAndDocumentFields
              {...sharedSectionProps}
              phase="required"
              onGenerateBurnerPersona={handleGenerateBurnerPersona}
              linkItemOptions={linkItemOptions}
              existingItems={existingItems}
            />
            <SecretAndDeveloperFields {...sharedSectionProps} phase="required" />

            {BANK_LINKABLE_TYPES.has(itemType) && (
              <div className="pt-1">
                <CustomSelect
                  label="Linked Bank Account (Optional)"
                  value={payloadFields.linkedBankAccountId ?? ''}
                  onChange={handleLinkedBankSelect}
                  options={bankAccountOptions}
                  placeholder="Select a Bank Account…"
                  searchable
                  createAction={{ label: 'Add Bank Account…', onClick: () => setShowQuickBankModal(true) }}
                />
              </div>
            )}
          </div>

          {/* COLLAPSIBLE OPTIONAL & ADDITIONAL DETAILS SECTION */}
          <div className="rounded-xl border border-border bg-background/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptional((prev) => !prev)}
              aria-expanded={showOptional}
              className="w-full min-h-[44px] px-4 py-3 flex items-center justify-between text-left hover:bg-surface-elevated/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">Additional &amp; Optional Details</span>
                {optionalFilledCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-accent/15 text-accent tabular-nums">{optionalFilledCount} filled</span>
                )}
              </div>
              <ChevronDown className={`h-4 w-4 text-text-secondary transition-transform ${showOptional ? 'rotate-180' : ''}`} />
            </button>

            {showOptional && (
              <div className="p-4 pt-3 border-t border-border space-y-4">
                <LoginAndCardFields {...sharedSectionProps} phase="optional" />
                <BankingAndPaymentFields {...sharedSectionProps} phase="optional" />
                <IdentityAndDocumentFields
                  {...sharedSectionProps}
                  phase="optional"
                  onGenerateBurnerPersona={handleGenerateBurnerPersona}
                  linkItemOptions={linkItemOptions}
                  existingItems={existingItems}
                />
                <SecretAndDeveloperFields {...sharedSectionProps} phase="optional" />

                {/* Custom Fields with Reordering */}
                <div className="space-y-2.5 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-ink">Custom Fields (Reorderable)</span>
                    <Button type="button" size="sm" variant="outline" onClick={addCustomField} className="gap-1 text-xs">
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Field</span>
                    </Button>
                  </div>
                  {customFields.length > 0 && (
                    <div className="space-y-2">
                      {customFields.map((cf, idx) => (
                        <div key={cf.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-border bg-surface/60">
                          <div className="sm:col-span-4">
                            <Input value={cf.label} onChange={(e) => updateCustomField(idx, { label: e.target.value })} placeholder="Field label" className="h-9 text-xs" />
                          </div>
                          <div className="sm:col-span-5">
                            <Input value={cf.value} onChange={(e) => updateCustomField(idx, { value: e.target.value })} placeholder="Field value" className="h-9 text-xs" />
                          </div>
                          <div className="sm:col-span-3 flex items-center justify-end gap-1">
                            <button type="button" onClick={() => moveCustomField(idx, -1)} disabled={idx === 0} aria-label={`Move ${cf.label || 'field'} up`} className="p-2 rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => moveCustomField(idx, 1)} disabled={idx === customFields.length - 1} aria-label={`Move ${cf.label || 'field'} down`} className="p-2 rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeCustomField(idx)} aria-label={`Remove ${cf.label || 'field'}`} className="p-2 rounded-lg text-text-secondary hover:text-danger hover:bg-danger/10 cursor-pointer">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-ink">Encrypted Notes</label>
                  <textarea value={payloadFields.notes ?? ''} onChange={(e) => updateField('notes', e.target.value)} placeholder="Private remarks or recovery notes…" rows={2} disabled={isSaving} className={inputClass} />
                </div>
              </div>
            )}
          </div>

          {error && <p className="text-[13px] font-medium text-danger" role="alert">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
            <Button type="submit" size="sm" isLoading={isSaving} disabled={isSaving} className="gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              <span>{editingItem ? 'Save Changes' : 'Encrypt & Save'}</span>
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={showQuickBankModal} onOpenChange={setShowQuickBankModal} title="Add & Link Bank Account" description="Create an encrypted bank account record without losing your current form inputs." size="md">
        <form onSubmit={handleQuickSaveBankAccount} className="space-y-3.5 pt-2">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Bank Name <span className="text-danger">*</span></label>
            <Input value={quickBankName} onChange={(e) => setQuickBankName(e.target.value)} placeholder="e.g. HDFC Bank, SBI" autoFocus required />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">Account Number <span className="text-danger">*</span></label>
            <Input value={quickBankAccountNo} onChange={(e) => setQuickBankAccountNo(e.target.value)} placeholder="Full account number" inputMode="numeric" className="font-mono tabular-nums" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">Record Title (Optional)</label>
              <Input value={quickBankTitle} onChange={(e) => setQuickBankTitle(e.target.value)} placeholder="e.g. HDFC Salary Account" />
            </div>
            <CustomSelect label="Account Type" value={quickBankType} onChange={setQuickBankType} options={BANK_ACCOUNT_TYPE_OPTIONS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">Account Holder</label>
              <Input value={quickBankHolder} onChange={(e) => setQuickBankHolder(e.target.value)} placeholder="Holder name" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">IFSC / Routing</label>
              <Input value={quickBankIfsc} onChange={(e) => setQuickBankIfsc(e.target.value)} onBlur={(e) => setQuickBankIfsc(e.target.value.toUpperCase())} placeholder="HDFC0000128" className="font-mono uppercase" />
            </div>
          </div>
          {quickBankError && <p className="text-[13px] font-medium text-danger" role="alert">{quickBankError}</p>}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowQuickBankModal(false)} disabled={isSavingQuickBank}>Cancel</Button>
            <Button type="submit" size="sm" isLoading={isSavingQuickBank}>Save &amp; Link Bank Account</Button>
          </div>
        </form>
      </Dialog>

      <GeneratorModal open={showGeneratorModal} onOpenChange={setShowGeneratorModal} onSelectSecret={(secret) => updateField(targetSecretField, secret)} />
    </>
  );
}
