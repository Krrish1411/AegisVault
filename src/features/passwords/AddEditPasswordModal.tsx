import * as React from 'react';
import { Key, Globe, User, FileText, Star, Lock, Sparkles, Layers, Clock, ShieldCheck, ChevronDown } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { CustomSelect } from '@/ui/primitives/CustomSelect';
import { GeneratorModal } from '@/features/generator/GeneratorModal';
import { generateTotp, parseOtpauthUri } from '@/domain/totp/totpEngine';
import { generatePassword } from '@/domain/generator/secretGenerator';
import type { VaultItemEnvelope, LoginPayload, PasswordHistoryEntry } from '@/domain/vault/types';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';
import { generateSecureId } from '@/lib/security/ids';

export interface AddEditPasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: VaultItemEnvelope | null;
  initialValues?: {
    title?: string;
    website?: string;
    username?: string;
    password?: string;
  };
  onSaved: () => void;
}

export function AddEditPasswordModal({
  open,
  onOpenChange,
  editingItem,
  initialValues,
  onSaved,
}: AddEditPasswordModalProps) {
  const addToast = useUiStore((state) => state.addToast);
  const activeVaultId = useUiStore((state) => state.activeVaultId);

  const [title, setTitle] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [website, setWebsite] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [favorite, setFavorite] = React.useState(false);
  const [targetVaultId, setTargetVaultId] = React.useState<string>(
    activeVaultId === 'all' ? 'vault-personal' : activeVaultId
  );
  const [expirationOption, setExpirationOption] = React.useState<string>('never');
  const [customExpiryDate, setCustomExpiryDate] = React.useState<string>('');

  // 2FA TOTP Authenticator State
  const [totpSecret, setTotpSecret] = React.useState('');
  const [liveTotpCode, setLiveTotpCode] = React.useState<string | null>(null);
  const [totpCountdown, setTotpCountdown] = React.useState<number>(30);

  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [showGeneratorModal, setShowGeneratorModal] = React.useState(false);
  const [showOptional, setShowOptional] = React.useState(false);

  const vaults = appVaultService.getVaultRecords();
  const vaultOptions = vaults.map((v) => ({
    value: v.id,
    label: v.name,
    description: v.description || 'Secure encrypted container',
  }));

  // Sync with editing item or initialValues
  React.useEffect(() => {
    if (editingItem) {
      const payload = editingItem.payload as Partial<LoginPayload>;
      setTitle(editingItem.title);
      setUsername(payload.username ?? '');
      setPassword(payload.password ?? '');
      setWebsite(payload.urls?.[0] ?? '');
      setNotes(payload.notes ?? '');
      setFavorite(editingItem.favorite);
      setTargetVaultId(editingItem.vaultId || 'vault-personal');
      const rawTotp = payload.totpSecret || (payload as Record<string, unknown>).totp as string || '';
      setTotpSecret(rawTotp);

      if (payload.expirationIntervalDays) {
        setExpirationOption(String(payload.expirationIntervalDays));
        setCustomExpiryDate('');
      } else if (payload.expiresAt) {
        setExpirationOption('custom');
        setCustomExpiryDate(payload.expiresAt.slice(0, 10));
      } else {
        setExpirationOption('never');
        setCustomExpiryDate('');
      }
      setShowOptional(Boolean(rawTotp || payload.notes || payload.expiresAt || payload.expirationIntervalDays));
    } else {
      setTitle(initialValues?.title ?? '');
      setUsername(initialValues?.username ?? '');
      setPassword(initialValues?.password ?? '');
      setWebsite(initialValues?.website ?? '');
      setNotes('');
      setFavorite(false);
      setTargetVaultId(activeVaultId === 'all' ? 'vault-personal' : activeVaultId);
      setExpirationOption('never');
      setCustomExpiryDate('');
      setTotpSecret('');
      setShowOptional(false);
    }
    setError(undefined);
  }, [editingItem, initialValues, open, activeVaultId]);

  const handleTotpChange = (val: string) => {
    const trimmed = val.trim();
    if (trimmed.startsWith('otpauth://')) {
      try {
        const parsed = parseOtpauthUri(trimmed);
        setTotpSecret(parsed.secret);
        if (!title && parsed.issuer) setTitle(parsed.issuer);
        if (!username && parsed.account) setUsername(parsed.account);
        return;
      } catch {
        // keep fallback
      }
    }
    setTotpSecret(val);
  };

  React.useEffect(() => {
    if (!totpSecret.trim()) {
      setLiveTotpCode(null);
      return;
    }
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotp(totpSecret.trim());
        if (active) {
          setLiveTotpCode(res.code);
          setTotpCountdown(res.secondsRemaining);
        }
      } catch {
        if (active) setLiveTotpCode(null);
      }
    };
    update();
    const interval = setInterval(update, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [totpSecret]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a title (e.g. Google, GitHub)');
      return;
    }
    if (!password) {
      setError('Please enter or generate a password');
      return;
    }

    setIsSaving(true);
    setError(undefined);

    try {
      const now = new Date().toISOString();

      let expiresAt: string | undefined = undefined;
      let expirationIntervalDays: number | undefined = undefined;

      if (expirationOption === 'custom' && customExpiryDate) {
        expiresAt = new Date(`${customExpiryDate}T23:59:59.999Z`).toISOString();
      } else if (expirationOption !== 'never' && !isNaN(Number(expirationOption))) {
        const days = Number(expirationOption);
        expirationIntervalDays = days;
        expiresAt = new Date(Date.now() + days * 86400000).toISOString();
      }

      const oldPayload = editingItem ? (editingItem.payload as Partial<LoginPayload>) : null;
      const isPasswordChanged = oldPayload ? oldPayload.password !== password : true;
      const lastPasswordRotatedAt = isPasswordChanged
        ? now
        : (oldPayload?.lastPasswordRotatedAt ?? now);

      const loginPayload: LoginPayload = {
        username: username.trim(),
        password,
        urls: website.trim() ? [website.trim()] : [],
        ...(totpSecret.trim() ? { totpSecret: totpSecret.trim(), totp: totpSecret.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        ...(expirationIntervalDays ? { expirationIntervalDays } : {}),
        lastPasswordRotatedAt,
      };

      // Handle password history if password was changed on an existing item
      let history: PasswordHistoryEntry[] = [...(editingItem?.passwordHistory ?? [])];
      if (editingItem && oldPayload) {
        if (oldPayload.password && oldPayload.password !== password) {
          const newHistoryEntry: PasswordHistoryEntry = {
            id: generateSecureId('hist'),
            password: oldPayload.password,
            archivedAt: now,
          };
          history = [newHistoryEntry, ...history].slice(0, 10);
        }
      }

      const item: VaultItemEnvelope = {
        id: editingItem?.id ?? generateSecureId('item'),
        type: 'login',
        title: title.trim(),
        favorite,
        archived: editingItem?.archived ?? false,
        vaultId: targetVaultId,
        createdAt: editingItem?.createdAt ?? now,
        updatedAt: now,
        expiresAt,
        payload: loginPayload as unknown as Record<string, unknown>,
        ...(history.length > 0 ? { passwordHistory: history } : {}),
      };

      await appVaultService.saveItem(item);

      addToast({
        title: editingItem ? 'Password Updated' : 'Password Saved',
        description: `"${title}" has been encrypted and saved to your vault.`,
        variant: 'success',
      });

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save password');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title={editingItem ? 'Edit Password' : 'Add New Password'}
        description="Credential fields are encrypted in an authenticated container before saving."
      >
        <form onSubmit={handleSave} className="space-y-4 pt-2">
          {/* Required Essentials */}
          <div className="rounded-xl border border-border bg-background/70 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-accent font-mono">
                Required Information
              </span>
              <span className="text-xs text-text-secondary">* Mandatory minimum</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 space-y-1.5">
                <label htmlFor="item-title" className="text-[13px] font-semibold text-ink">
                  Title / Service Name <span className="text-danger">*</span>
                </label>
                <Input
                  id="item-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. GitHub, Google, ProtonMail"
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
                className={`mt-6 flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer active:scale-95 ${
                  favorite
                    ? 'border-warning/50 bg-warning/10 text-warning'
                    : 'border-border bg-surface text-text-secondary hover:text-ink'
                }`}
              >
                <Star className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="item-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                  <Key className="h-3.5 w-3.5 text-accent" />
                  <span>Password <span className="text-danger">*</span></span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const pwd = generatePassword({
                        length: 20,
                        uppercase: true,
                        lowercase: true,
                        numbers: true,
                        symbols: true,
                        excludeAmbiguous: false,
                      });
                      setPassword(pwd.secret);
                      addToast({
                        title: 'Strong Password Generated',
                        description: '20-character high-entropy password created',
                        variant: 'success',
                      });
                    }}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline focus:outline-none cursor-pointer"
                    title="Generate strong 20-character password in 1 click"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Quick Generate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGeneratorModal(true)}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-text-secondary hover:text-ink hover:underline focus:outline-none cursor-pointer"
                    title="Customize length, passphrase, or PIN"
                  >
                    <span>Options…</span>
                  </button>
                </div>
              </div>
              <SecretInput
                id="item-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter or generate password…"
                disabled={isSaving}
                allowCopy={false}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="item-username" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Username or Email</span>
                </label>
                <Input
                  id="item-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="user@example.com"
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="item-website" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Website URL</span>
                </label>
                <Input
                  id="item-website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://github.com"
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          {/* High-frequency 2FA / TOTP field directly in main form so users never miss it */}
          <div className="space-y-2 p-3.5 rounded-xl border border-border bg-surface/60">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="item-totp" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                <span>Two-Factor Authenticator (TOTP) <span className="text-text-muted font-normal">(Optional)</span></span>
              </label>
              {liveTotpCode && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-text-secondary tabular-nums">{totpCountdown}s</span>
                  <span className="font-mono text-[13px] font-bold text-accent px-2 py-0.5 rounded-md bg-accent/10 tracking-wider tabular-nums">
                    {liveTotpCode.slice(0, 3)} {liveTotpCode.slice(3)}
                  </span>
                </div>
              )}
            </div>
            <Input
              id="item-totp"
              value={totpSecret}
              onChange={(e) => handleTotpChange(e.target.value)}
              placeholder="Base32 key (e.g. JBSWY3DPEHPK3PXP) or otpauth:// URI"
              disabled={isSaving}
              className="font-mono text-[13px]"
            />
            <p className="text-[13px] text-text-secondary">
              Paste secret key or <span className="font-mono text-xs">otpauth://</span> URI for live 6-digit codes.
            </p>
          </div>

          {/* Collapsible Optional Section */}
          <div className="rounded-xl border border-border bg-background/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptional((prev) => !prev)}
              aria-expanded={showOptional}
              className="w-full min-h-[44px] px-4 py-3 flex items-center justify-between text-left hover:bg-surface-elevated/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">
                  Optional &amp; Security Details
                </span>
                {(notes || expirationOption !== 'never') && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-accent/15 text-accent">
                    Configured
                  </span>
                )}
              </div>
              <ChevronDown className={`h-4 w-4 text-text-secondary transition-transform ${showOptional ? 'rotate-180' : ''}`} />
            </button>

            {showOptional && (
              <div className="p-4 pt-2 border-t border-border space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-accent" />
                    <span>Store in Vault</span>
                  </label>
                  <CustomSelect
                    value={targetVaultId}
                    onChange={setTargetVaultId}
                    options={vaultOptions}
                    disabled={isSaving}
                  />
                </div>

                {/* Password Expiration & Age Policy */}
                <div className="space-y-2.5 p-3.5 rounded-xl border border-border bg-surface/60">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-accent" />
                      <span>Password Expiration Policy</span>
                    </label>
                    <span className="text-[13px] font-mono text-accent font-semibold">
                      {expirationOption === 'never'
                        ? 'Never expires'
                        : expirationOption === 'custom'
                          ? customExpiryDate ? `Expires: ${customExpiryDate}` : 'Select date'
                          : `Expires in ${expirationOption} days`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-0.5">
                    {[
                      { id: 'never', label: 'Never' },
                      { id: '30', label: '30 Days' },
                      { id: '60', label: '60 Days' },
                      { id: '90', label: '90 Days' },
                      { id: '180', label: '180 Days' },
                      { id: '365', label: '1 Year' },
                      { id: 'custom', label: 'Custom' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExpirationOption(opt.id)}
                        className={`min-h-[38px] py-1.5 px-2 rounded-lg text-[13px] font-medium border transition-all cursor-pointer text-center ${
                          expirationOption === opt.id
                            ? 'bg-accent text-accent-foreground border-accent shadow-xs'
                            : 'bg-background text-text-secondary border-border hover:text-ink hover:border-accent/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {expirationOption === 'custom' && (
                    <div className="pt-1.5">
                      <label className="text-xs text-text-secondary block mb-1">Custom Expiration Date</label>
                      <Input
                        type="date"
                        value={customExpiryDate}
                        onChange={(e) => setCustomExpiryDate(e.target.value)}
                        min={new Date().toISOString().slice(0, 10)}
                        disabled={isSaving}
                        className="h-10 text-sm"
                      />
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <label htmlFor="item-notes" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-text-secondary" />
                    <span>Notes (Encrypted)</span>
                  </label>
                  <textarea
                    id="item-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Additional secure notes…"
                    rows={2}
                    disabled={isSaving}
                    className="flex w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-ink placeholder:text-text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
              </div>
            )}
          </div>

          {error && <p className="text-[13px] font-medium text-danger" role="alert">{error}</p>}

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

      {/* Embedded Secret Generator Modal */}
      <GeneratorModal
        open={showGeneratorModal}
        onOpenChange={setShowGeneratorModal}
        onSelectSecret={(secret) => {
          setPassword(secret);
          if (error) setError(undefined);
        }}
      />
    </>
  );
}
