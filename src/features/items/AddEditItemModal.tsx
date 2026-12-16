import * as React from 'react';
import { generateSecureId } from '@/lib/security/ids';
import {
  Star,
  Lock,
  Sparkles,
  MapPin,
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
import { SecretInput } from '@/ui/primitives/SecretInput';
import { CustomSelect, type SelectOption } from '@/ui/primitives/CustomSelect';
import { GeneratorModal } from '@/features/generator/GeneratorModal';
import { detectCardIssuer, formatCardNumber, formatPan } from '@/domain/cards/cardHelpers';
import { generateBurnerPersona } from '@/domain/generator/burnerPersonaGenerator';
import { applyCaretPreservingFormat } from '@/lib/ui/caretInput';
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
  DOCUMENT_TYPE_OPTIONS,
  INSURANCE_TYPE_OPTIONS,
  ITEM_TYPE_SELECT_OPTIONS,
  PRIVATE_KEY_TYPE_OPTIONS,
  TAX_ID_TYPE_OPTIONS,
  TOTP_ALGORITHM_OPTIONS,
  TOTP_DIGITS_OPTIONS,
  WALLET_CHAIN_OPTIONS,
  validateItemRequiredFields,
} from './itemFormConfig';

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
        if (typeof v === 'string') {
          normalized[k] = v;
        } else if (typeof v === 'number') {
          normalized[k] = String(v);
        } else if (Array.isArray(v) && v.every((x) => typeof x === 'string')) {
          normalized[k] = v.join(', ');
        }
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

  const linkItemOptions: readonly SelectOption[] = React.useMemo(() => {
    const defaultOpt: SelectOption = { value: '', label: 'None (Standalone Document / Item)' };
    const mapped: SelectOption[] = existingItems.map((i) => ({
      value: i.id,
      label: `${i.title} (${i.type.replace(/_/g, ' ')})`,
    }));
    return [defaultOpt, ...mapped];
  }, [existingItems]);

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
      setPayloadFields((prev) => ({
        ...prev,
        linkedBankAccountId: '',
        linkedBankAccountTitle: '',
      }));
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
      const resolvedTitle =
        quickBankTitle.trim() ||
        `${quickBankName.trim()} (${quickBankAccountNo.trim().slice(-4)})`;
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

      addToast({
        title: 'Bank Account Added & Linked',
        description: `"${resolvedTitle}" is ready and linked.`,
        variant: 'success',
      });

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
    if (!title) {
      setTitle(burner.title);
    }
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
    addToast({
      title: 'Burner Persona Generated',
      description: `Created disposable persona for ${burner.fullName} (${burner.city}).`,
      variant: 'default',
    });
  };

  // Custom field operations (Add, Move Up/Down, Update, Delete)
  const addCustomField = () => {
    setCustomFields((prev) => [
      ...prev,
      { id: generateSecureId('cf'), label: '', type: 'text', value: '' },
    ]);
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

      // Normalize case on save without blocking cursor during typing
      const cleanedPayload: Record<string, unknown> = {};
      for (const [k, rawVal] of Object.entries(payloadFields)) {
        let val = rawVal.trim();
        if (UPPERCASE_SAVE_KEYS.has(k)) val = val.toUpperCase();
        if (LOWERCASE_SAVE_KEYS.has(k)) val = val.toLowerCase();
        if (val !== '') {
          cleanedPayload[k] = val;
        }
      }

      if (itemType === 'totp' && cleanedPayload.period) {
        const parsedPeriod = Number(cleanedPayload.period);
        cleanedPayload.period = Number.isFinite(parsedPeriod) && parsedPeriod > 0 ? parsedPeriod : 30;
      }
      if (itemType === 'totp' && cleanedPayload.digits) {
        cleanedPayload.digits = cleanedPayload.digits === '8' ? 8 : 6;
      }

      // Password history check if password changed
      let history: PasswordHistoryEntry[] = [...(editingItem?.passwordHistory ?? [])];
      if (editingItem && payloadFields.password) {
        const oldPayload = editingItem.payload as Record<string, string>;
        if (oldPayload.password && oldPayload.password !== payloadFields.password) {
          history = [
            { id: generateSecureId('hist'), password: oldPayload.password, archivedAt: now },
            ...history,
          ].slice(0, 10);
        }
      }

      // MPIN history check if bank account MPIN changed
      let mpinHistory: MpinHistoryEntry[] = [
        ...(((editingItem?.payload as Record<string, unknown>)?.mpinHistory as MpinHistoryEntry[]) ?? []),
      ];
      if (editingItem && itemType === 'bank_account' && payloadFields.mpin) {
        const oldPayload = editingItem.payload as Record<string, unknown>;
        if (oldPayload.mpin && oldPayload.mpin !== payloadFields.mpin) {
          mpinHistory = [
            { id: generateSecureId('mpin'), pin: String(oldPayload.mpin), archivedAt: now },
            ...mpinHistory,
          ].slice(0, 10);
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
        payload: {
          ...cleanedPayload,
          ...(mpinHistory.length > 0 ? { mpinHistory } : {}),
        },
        ...(history.length > 0 ? { passwordHistory: history } : {}),
      };

      await appVaultService.saveItem(item);

      const linkTargets = [payloadFields.linkedItemId, payloadFields.linkedBankAccountId].filter(
        (id): id is string => Boolean(id)
      );
      for (const targetId of linkTargets) {
        await appVaultService.linkItemToItem(item.id, targetId);
      }

      addToast({
        title: editingItem ? 'Item Updated' : 'Item Saved',
        description: `"${title.trim()}" encrypted with XChaCha20-Poly1305.`,
        variant: 'success',
      });

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setIsSaving(false);
    }
  };

  const optionalFilledCount = React.useMemo(() => {
    const ignored = new Set([
      'password',
      'profilePassword',
      'cardNumber',
      'bankName',
      'accountNumber',
      'upiId',
      'upiPin',
      'pin',
      'fullName',
      'panNumber',
      'aadhaarNumber',
      'passportNumber',
      'licenseNumber',
      'epicNumber',
      'taxIdNumber',
      'policyNumber',
      'contactName',
      'primaryPhone',
      'content',
      'secret',
      'seedPhrase',
      'privateKey',
      'apiKey',
    ]);
    const payloadCount = Object.entries(payloadFields).filter(
      ([k, v]) => !ignored.has(k) && v.trim().length > 0
    ).length;
    return payloadCount + customFields.filter((cf) => cf.label.trim() || cf.value.trim()).length;
  }, [payloadFields, customFields]);

  const inputClass =
    'flex w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50';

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
          {/* Type Selector (new items only) */}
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
              <span className="text-xs font-bold uppercase tracking-wider text-accent font-mono">
                Required Information
              </span>
              <span className="text-xs text-text-secondary">* Mandatory minimum</span>
            </div>

            {/* Title + Favorite */}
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
                  favorite
                    ? 'border-warning/50 bg-warning/10 text-warning'
                    : 'border-border bg-surface text-text-secondary hover:text-ink'
                }`}
              >
                <Star className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Required fields specific to each type */}
            {(itemType === 'login' ||
              itemType === 'email' ||
              itemType === 'application' ||
              itemType === 'bank_login') && (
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
            )}

            {itemType === 'bank_profile' && (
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
            )}

            {(itemType === 'credit_card' || itemType === 'debit_card') && (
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
            )}

            {itemType === 'bank_account' && (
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
            )}

            {itemType === 'upi' && (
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
            )}

            {itemType === 'upi_pin' && (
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
            )}

            {itemType === 'atm_pin' && (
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
            )}

            {(itemType === 'address' || itemType === 'identity') && (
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
                      onClick={handleGenerateBurnerPersona}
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
            )}

            {itemType === 'pan' && (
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
            )}

            {itemType === 'aadhaar' && (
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
            )}

            {itemType === 'passport' && (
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
            )}

            {itemType === 'driving_license' && (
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
            )}

            {itemType === 'voter_id' && (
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
            )}

            {itemType === 'tax_id' && (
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
            )}

            {itemType === 'insurance' && (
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
            )}

            {itemType === 'emergency_contact' && (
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
            )}

            {itemType === 'document' && (
              <CustomSelect
                label="Document Type"
                value={payloadFields.documentType ?? 'cancelled_cheque'}
                onChange={(val) => updateField('documentType', val)}
                options={DOCUMENT_TYPE_OPTIONS}
                disabled={isSaving}
              />
            )}

            {itemType === 'secure_note' && (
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
            )}

            {itemType === 'totp' && (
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
            )}

            {itemType === 'wallet_seed' && (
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
            )}

            {itemType === 'private_key' && (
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
            )}

            {itemType === 'api_key' && (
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
            )}

            {itemType === 'ssh_key' && (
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
            )}

            {/* Linked Bank Account Picker (Shown prominently for bank_login, bank_profile, debit_card, upi, upi_pin, atm_pin) */}
            {BANK_LINKABLE_TYPES.has(itemType) && (
              <div className="pt-1">
                <CustomSelect
                  label="Linked Bank Account (Optional)"
                  value={payloadFields.linkedBankAccountId ?? ''}
                  onChange={handleLinkedBankSelect}
                  options={bankAccountOptions}
                  placeholder="Select a Bank Account…"
                  searchable
                  createAction={{
                    label: 'Add Bank Account…',
                    onClick: () => setShowQuickBankModal(true),
                  }}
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
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">
                  Additional &amp; Optional Details
                </span>
                {optionalFilledCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-accent/15 text-accent tabular-nums">
                    {optionalFilledCount} filled
                  </span>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 text-text-secondary transition-transform ${showOptional ? 'rotate-180' : ''}`}
              />
            </button>

            {showOptional && (
              <div className="p-4 pt-3 border-t border-border space-y-4">
                {/* Login / Bank Login / Email / App optional fields */}
                {(itemType === 'login' ||
                  itemType === 'email' ||
                  itemType === 'application' ||
                  itemType === 'bank_login') && (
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
                      <label className="text-[13px] font-semibold text-ink">
                        Portal / Website URL
                      </label>
                      <Input
                        value={
                          payloadFields.loginUrl ?? payloadFields.urls ?? ''
                        }
                        onChange={(e) =>
                          updateField(itemType === 'bank_login' ? 'loginUrl' : 'urls', e.target.value)
                        }
                        placeholder="https://…"
                        disabled={isSaving}
                      />
                    </div>
                  </div>
                )}

                {itemType === 'bank_profile' && (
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
                )}

                {(itemType === 'credit_card' || itemType === 'debit_card') && (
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
                )}

                {itemType === 'bank_account' && (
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
                        <label className="text-[13px] font-semibold text-ink">
                          Customer ID / CIF
                        </label>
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
                        <label className="text-[13px] font-semibold text-ink">
                          Net Banking User ID
                        </label>
                        <Input
                          value={payloadFields.netBankingUserId ?? ''}
                          onChange={(e) => updateField('netBankingUserId', e.target.value)}
                          placeholder="NetBanking User ID"
                          disabled={isSaving}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[13px] font-semibold text-ink">
                            Net Banking Password
                          </label>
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
                        <label className="text-[13px] font-semibold text-ink">
                          Transaction Password
                        </label>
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
                )}

                {itemType === 'upi' && (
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
                )}

                {(itemType === 'upi_pin' || itemType === 'atm_pin') && (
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
                        updateField(
                          itemType === 'upi_pin' ? 'upiId' : 'cardTitle',
                          e.target.value
                        )
                      }
                      placeholder={itemType === 'upi_pin' ? 'user@bank' : 'e.g. ICICI Debit'}
                      disabled={isSaving}
                    />
                  </div>
                )}

                {(itemType === 'address' || itemType === 'identity') && (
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
                )}

                {itemType === 'pan' && (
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
                )}

                {itemType === 'aadhaar' && (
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
                )}

                {(itemType === 'passport' ||
                  itemType === 'driving_license' ||
                  itemType === 'voter_id' ||
                  itemType === 'tax_id') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-semibold text-ink">Full / Legal Name</label>
                      <Input
                        value={payloadFields.fullName ?? payloadFields.legalName ?? ''}
                        onChange={(e) =>
                          updateField(
                            itemType === 'tax_id' ? 'legalName' : 'fullName',
                            e.target.value
                          )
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
                )}

                {itemType === 'insurance' && (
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
                )}

                {itemType === 'emergency_contact' && (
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
                )}

                {itemType === 'document' && (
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
                )}

                {itemType === 'totp' && (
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
                )}

                {itemType === 'wallet_seed' && (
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
                        <label className="text-[13px] font-semibold text-ink">
                          25th Word Passphrase
                        </label>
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
                )}

                {itemType === 'private_key' && (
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
                )}

                {itemType === 'api_key' && (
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
                )}

                {itemType === 'ssh_key' && (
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
                )}

                {/* Custom Fields with Reordering */}
                <div className="space-y-2.5 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-ink">
                      Custom Fields (Reorderable)
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addCustomField}
                      className="gap-1 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Field</span>
                    </Button>
                  </div>
                  {customFields.length > 0 && (
                    <div className="space-y-2">
                      {customFields.map((cf, idx) => (
                        <div
                          key={cf.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border border-border bg-surface/60"
                        >
                          <div className="sm:col-span-4">
                            <Input
                              value={cf.label}
                              onChange={(e) => updateCustomField(idx, { label: e.target.value })}
                              placeholder="Field label"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <Input
                              value={cf.value}
                              onChange={(e) => updateCustomField(idx, { value: e.target.value })}
                              placeholder="Field value"
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-3 flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => moveCustomField(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Move ${cf.label || 'field'} up`}
                              className="p-2 rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCustomField(idx, 1)}
                              disabled={idx === customFields.length - 1}
                              aria-label={`Move ${cf.label || 'field'} down`}
                              className="p-2 rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCustomField(idx)}
                              aria-label={`Remove ${cf.label || 'field'}`}
                              className="p-2 rounded-lg text-text-secondary hover:text-danger hover:bg-danger/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Encrypted Notes */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-ink">Encrypted Notes</label>
                  <textarea
                    value={payloadFields.notes ?? ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    placeholder="Private remarks or recovery notes…"
                    rows={2}
                    disabled={isSaving}
                    className={inputClass}
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="text-[13px] font-medium text-danger" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>

            <Button type="submit" size="sm" isLoading={isSaving} disabled={isSaving} className="gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              <span>{editingItem ? 'Save Changes' : 'Encrypt & Save'}</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Inline Quick Add Bank Account Dialog */}
      <Dialog
        open={showQuickBankModal}
        onOpenChange={setShowQuickBankModal}
        title="Add & Link Bank Account"
        description="Create an encrypted bank account record without losing your current form inputs."
        size="md"
      >
        <form onSubmit={handleQuickSaveBankAccount} className="space-y-3.5 pt-2">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Bank Name <span className="text-danger">*</span>
            </label>
            <Input
              value={quickBankName}
              onChange={(e) => setQuickBankName(e.target.value)}
              placeholder="e.g. HDFC Bank, SBI"
              autoFocus
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-ink">
              Account Number <span className="text-danger">*</span>
            </label>
            <Input
              value={quickBankAccountNo}
              onChange={(e) => setQuickBankAccountNo(e.target.value)}
              placeholder="Full account number"
              inputMode="numeric"
              className="font-mono tabular-nums"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">Record Title (Optional)</label>
              <Input
                value={quickBankTitle}
                onChange={(e) => setQuickBankTitle(e.target.value)}
                placeholder="e.g. HDFC Salary Account"
              />
            </div>
            <CustomSelect
              label="Account Type"
              value={quickBankType}
              onChange={setQuickBankType}
              options={BANK_ACCOUNT_TYPE_OPTIONS}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">Account Holder</label>
              <Input
                value={quickBankHolder}
                onChange={(e) => setQuickBankHolder(e.target.value)}
                placeholder="Holder name"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-ink">IFSC / Routing</label>
              <Input
                value={quickBankIfsc}
                onChange={(e) => setQuickBankIfsc(e.target.value)}
                onBlur={(e) => setQuickBankIfsc(e.target.value.toUpperCase())}
                placeholder="HDFC0000128"
                className="font-mono uppercase"
              />
            </div>
          </div>
          {quickBankError && (
            <p className="text-[13px] font-medium text-danger" role="alert">
              {quickBankError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowQuickBankModal(false)}
              disabled={isSavingQuickBank}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSavingQuickBank}>
              Save &amp; Link Bank Account
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Embedded Secret Generator Modal */}
      <GeneratorModal
        open={showGeneratorModal}
        onOpenChange={setShowGeneratorModal}
        onSelectSecret={(secret) => {
          updateField(targetSecretField, secret);
        }}
      />
    </>
  );
}
