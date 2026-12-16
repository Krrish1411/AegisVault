import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Key,
  ShieldCheck,
  Plus,
  User,
  Copy,
  Check,
  X,
  Upload,
  Download,
  Clock,
  ArrowRight,
  Building2,
  CreditCard,
  FileText,
  Wallet,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { EmptyState } from '@/ui/primitives/EmptyState';
import { appVaultService } from '@/application/services/AppVaultService';
import { AddEditItemModal } from '@/features/items/AddEditItemModal';
import { PasswordDetailSheet } from '@/features/passwords/PasswordDetailSheet';
import { OnboardingTourModal } from '@/features/onboarding/OnboardingTourModal';
import { ImportExternalModal } from '@/features/migration/ImportExternalModal';
import { ExportBackupModal } from '@/features/backup/ExportBackupModal';
import { analyzeVaultHealth } from '@/domain/security-center/securityAnalyzer';
import { generateTotp } from '@/domain/totp/totpEngine';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { useUiStore } from '@/state/uiStore';
import { useSessionStore } from '@/state/sessionStore';
import type { VaultItemEnvelope, LoginPayload } from '@/domain/vault/types';

const ONBOARDING_DISMISSED_KEY = 'aegisvault_onboarding_dismissed';
const LAST_BACKUP_KEY = 'aegisvault_last_backup_at';
const TOUR_SEEN_KEY = 'aegisvault_tour_seen_v1';
const DEMO_TOUR_SEEN_KEY = 'aegisvault_demo_tour_seen_v1';

const MONOGRAM_TINTS = [
  'bg-sky-500/15 text-sky-400 border-sky-500/25',
  'bg-violet-500/15 text-violet-400 border-violet-500/25',
  'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  'bg-amber-500/15 text-amber-400 border-amber-500/25',
  'bg-rose-500/15 text-rose-400 border-rose-500/25',
] as const;

function getBrandTint(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return MONOGRAM_TINTS[Math.abs(hash) % MONOGRAM_TINTS.length]!;
}

export function DashboardScreen() {
  const navigate = useNavigate();
  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const addToast = useUiStore((s) => s.addToast);
  const isDemoMode = useSessionStore((s) => s.isDemoMode);

  const [items, setItems] = React.useState<VaultItemEnvelope[]>([]);
  const [vaultName, setVaultName] = React.useState('Personal Vault');
  const [healthScore, setHealthScore] = React.useState<number>(100);
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [showTourModal, setShowTourModal] = React.useState(false);
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [showExportModal, setShowExportModal] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<VaultItemEnvelope | null>(null);
  const [selectedItem, setSelectedItem] = React.useState<VaultItemEnvelope | null>(null);
  const [showDetail, setShowDetail] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [totpTick, setTotpTick] = React.useState(() => Math.floor(Date.now() / 1000));
  const [totpMap, setTotpMap] = React.useState<Record<string, { code: string; remainingSeconds: number }>>({});
  const [onboardingDismissed, setOnboardingDismissed] = React.useState(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true';
  });

  const refreshData = React.useCallback(() => {
    const domain = appVaultService.getDecryptedVault();
    if (domain) {
      setItems(domain.items.filter((i) => !i.archived));
      setVaultName(domain.metadata.name);
      const report = analyzeVaultHealth(domain);
      setHealthScore(report.overallScore);
    }
  }, []);

  React.useEffect(() => {
    refreshData();
  }, [refreshData, vaultRevision]);

  // Auto-open the 3-step product tour once after vault creation or first Demo Vault launch
  React.useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    const key = isDemoMode ? DEMO_TOUR_SEEN_KEY : TOUR_SEEN_KEY;
    if (localStorage.getItem(key) !== 'true') {
      setShowTourModal(true);
    }
  }, [isDemoMode]);

  const handleTourOpenChange = (nextOpen: boolean) => {
    setShowTourModal(nextOpen);
    if (!nextOpen && typeof localStorage !== 'undefined') {
      const key = isDemoMode ? DEMO_TOUR_SEEN_KEY : TOUR_SEEN_KEY;
      localStorage.setItem(key, 'true');
    }
  };

  const loginItems = React.useMemo(
    () => items.filter((i) => i.type === 'login' || i.type === 'email' || i.type === 'application'),
    [items]
  );

  const totpItems = React.useMemo(
    () =>
      loginItems.filter((i) => {
        const p = i.payload as Partial<LoginPayload> | undefined;
        return Boolean(p?.totpSecret);
      }),
    [loginItems]
  );

  React.useEffect(() => {
    if (totpItems.length === 0) return;
    const interval = setInterval(() => {
      setTotpTick(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [totpItems.length]);

  const lastBackupAt = React.useMemo(() => {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_BACKUP_KEY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultRevision, showExportModal]);

  const hasSavedLogin = loginItems.length > 0;
  const hasImported = items.length >= 3;
  const hasBackup = Boolean(lastBackupAt);
  const completedSteps = 1 + (hasSavedLogin ? 1 : 0) + (hasImported ? 1 : 0) + (hasBackup ? 1 : 0);

  const dismissOnboarding = () => {
    setOnboardingDismissed(true);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true');
    }
  };

  const quickCopyLogins = React.useMemo(() => {
    const pinned = loginItems.filter((i) => i.favorite);
    const others = loginItems
      .filter((i) => !i.favorite)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return [...pinned, ...others].slice(0, 6);
  }, [loginItems]);

  React.useEffect(() => {
    let cancelled = false;
    const withTotp = quickCopyLogins.filter((i) => Boolean((i.payload as Partial<LoginPayload> | undefined)?.totpSecret));
    if (withTotp.length === 0) {
      setTotpMap({});
      return;
    }
    void Promise.all(
      withTotp.map(async (item) => {
        const secret = (item.payload as Partial<LoginPayload>).totpSecret!;
        try {
          const res = await generateTotp(secret);
          return [item.id, { code: res.code, remainingSeconds: res.secondsRemaining }] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, { code: string; remainingSeconds: number }> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      setTotpMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [quickCopyLogins, totpTick]);

  const handleCopyUser = async (item: VaultItemEnvelope) => {
    const username = ((item.payload as Partial<LoginPayload> | undefined)?.username ?? '').trim();
    if (!username) return;
    await webClipboard.writeText(username, { autoClearMs: 20000 });
    setCopiedId(`${item.id}-user`);
    setTimeout(() => setCopiedId(null), 1500);
    addToast({
      title: 'Username copied',
      variant: 'success',
      clipboardCountdownMs: 20000,
      durationMs: 20000,
    });
  };

  const handleCopyPassword = async (item: VaultItemEnvelope) => {
    const password = (item.payload as Partial<LoginPayload> | undefined)?.password ?? '';
    if (!password) return;
    await webClipboard.writeText(password, { autoClearMs: 20000 });
    setCopiedId(`${item.id}-pass`);
    setTimeout(() => setCopiedId(null), 1500);
    addToast({
      title: 'Password copied',
      variant: 'success',
      clipboardCountdownMs: 20000,
      durationMs: 20000,
    });
  };

  const cardCount = items.filter((i) => i.type === 'debit_card' || i.type === 'credit_card').length;
  const bankCount = items.filter(
    (i) => i.type === 'bank_account' || i.type === 'bank_login' || i.type === 'upi'
  ).length;
  const docCount = items.filter((i) => i.type === 'document' || i.type === 'secure_note').length;
  const walletCount = items.filter(
    (i) => i.type === 'wallet_seed' || i.type === 'private_key' || i.type === 'ssh_key' || i.type === 'api_key'
  ).length;

  const progressOffset = 113 - (113 * completedSteps) / 4;

  return (
    <div className="space-y-6 anim-fade-up w-full">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-ink">{vaultName}</h1>
          <p className="text-sm text-text-secondary mt-0.5">
            Local zero-knowledge vault · Argon2id + XChaCha20-Poly1305
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowExportModal(true)}
            className="min-h-[44px] px-4 gap-1.5 text-[13px] font-semibold"
          >
            <Download className="h-4 w-4" />
            <span>Backup</span>
          </Button>
          <Button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="min-h-[44px] px-4 gap-1.5 text-[13px] font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Add Item</span>
          </Button>
        </div>
      </div>

      {/* Dismissible Zeigarnik Onboarding Progress Strip */}
      {!onboardingDismissed && completedSteps < 4 && (
        <section
          aria-label="Vault setup checklist"
          className="rounded-2xl border border-line bg-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  className="text-line"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeDasharray="113"
                  strokeDashoffset={progressOffset}
                  strokeLinecap="round"
                  className="text-accent transition-all duration-300"
                />
              </svg>
              <span className="absolute font-mono text-xs font-semibold text-ink tabular-nums">
                {completedSteps}/4
              </span>
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-ink">
                {completedSteps} of 4 Complete
              </h2>
              <p className="text-xs text-text-secondary">
                Finish securing your local vault
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
              <Check className="h-3.5 w-3.5" />
              <span>Vault Created</span>
            </span>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                hasSavedLogin
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                  : 'bg-moss border-line text-ink hover:border-accent/40'
              }`}
            >
              {hasSavedLogin ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-accent" />}
              <span>Save 1st Login</span>
            </button>

            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                hasImported
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                  : 'bg-moss border-line text-ink hover:border-accent/40'
              }`}
            >
              {hasImported ? <Check className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5 text-accent" />}
              <span>Import Chrome / Bitwarden</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                hasBackup
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                  : 'bg-moss border-line text-ink hover:border-accent/40'
              }`}
            >
              {hasBackup ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5 text-accent" />}
              <span>Export Backup</span>
            </button>

            <button
              type="button"
              onClick={dismissOnboarding}
              aria-label="Dismiss setup checklist"
              className="p-2 rounded-xl text-text-muted hover:text-ink hover:bg-moss transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Open 4-Column Hairline Metric Strip */}
      <section
        aria-label="Vault overview metrics"
        className="border-y border-line py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 lg:divide-x divide-line"
      >
        <div className="space-y-1">
          <p className="text-[13px] text-text-secondary font-medium">Total Items</p>
          <p className="text-[28px] leading-tight font-display font-bold text-ink tabular-nums">
            {items.length}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/security-center')}
          className="lg:pl-6 space-y-1 text-left hover:text-accent transition-colors cursor-pointer"
        >
          <p className="text-[13px] text-text-secondary font-medium flex items-center gap-1.5">
            <span>Vault Health Score</span>
            <ShieldCheck className="h-4 w-4 text-accent" />
          </p>
          <p className="text-[28px] leading-tight font-display font-bold text-ink tabular-nums">
            {healthScore}%
          </p>
        </button>

        <div className="lg:pl-6 space-y-1 pt-4 sm:pt-0">
          <p className="text-[13px] text-text-secondary font-medium flex items-center gap-1.5">
            <span>Active 2FA Codes</span>
            <Clock className="h-4 w-4 text-accent" />
          </p>
          <p className="text-[28px] leading-tight font-display font-bold text-ink tabular-nums">
            {totpItems.length}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowExportModal(true)}
          className="lg:pl-6 space-y-1 pt-4 sm:pt-0 text-left hover:text-accent transition-colors cursor-pointer"
        >
          <p className="text-[13px] text-text-secondary font-medium">Last Encrypted Backup</p>
          <p className="text-sm font-mono font-semibold text-ink tabular-nums pt-1.5">
            {lastBackupAt ? new Date(lastBackupAt).toLocaleDateString() : 'Not backed up yet'}
          </p>
        </button>
      </section>

      {/* Pinned & Recently Used Quick-Copy Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-bold text-ink">
            Pinned &amp; Recently Used
          </h2>
          <button
            type="button"
            onClick={() => navigate('/passwords')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer"
          >
            <span>View all logins</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {quickCopyLogins.length === 0 ? (
          <EmptyState
            icon={<Key className="h-6 w-6" />}
            title="No Logins Saved Yet"
            description="Add your first password or import from Chrome/Bitwarden to see quick-copy cards here."
            primaryAction={
              <Button size="sm" onClick={() => setShowAddModal(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Add First Login</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {quickCopyLogins.map((item) => {
              const payload = (item.payload ?? {}) as Partial<LoginPayload>;
              const initials = (item.title || 'AE').slice(0, 2).toUpperCase();
              const totpEntry = totpMap[item.id];
              const totpCode = totpEntry?.code ?? null;
              const totpRemaining = totpEntry?.remainingSeconds ?? 30;

              const totpColorClass =
                totpRemaining < 4
                  ? 'text-rose-500'
                  : totpRemaining < 7
                    ? 'text-amber-500'
                    : 'text-accent';
              const totpOffset = 88 - (88 * totpRemaining) / 30;

              return (
                <div
                  key={item.id}
                  className="vault-panel rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-accent/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedItem(item);
                      setShowDetail(true);
                    }}
                    className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center font-display font-bold text-[13px] shrink-0 ${getBrandTint(item.title || 'Aegis')}`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-semibold text-sm text-ink truncate">
                        {item.title}
                      </p>
                      <p className="text-[13px] text-text-secondary truncate">
                        {payload.username || 'No username'}
                      </p>
                    </div>
                  </button>

                  {totpCode && (
                    <div className="flex items-center justify-between rounded-xl border border-line bg-moss/60 px-3 py-1.5">
                      <span className={`font-mono text-sm font-semibold tabular-nums tracking-wider ${totpColorClass}`}>
                        {totpCode.slice(0, 3)} {totpCode.slice(3)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <svg className="w-6 h-6 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                          <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="3" className="text-border" />
                          <circle
                            cx="18"
                            cy="18"
                            r="14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeDasharray="88"
                            strokeDashoffset={totpOffset}
                            strokeLinecap="round"
                            className={`transition-colors ${totpColorClass}`}
                          />
                        </svg>
                        <span className="font-mono text-[13px] text-text-secondary tabular-nums">
                          {totpRemaining}s
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUser(item)}
                      disabled={!payload.username}
                      aria-label={`Copy username for ${item.title}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 rounded-xl border border-line bg-moss/50 hover:bg-moss text-[13px] font-medium text-ink disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {copiedId === `${item.id}-user` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <User className="h-3.5 w-3.5 text-text-secondary" />
                      )}
                      <span>Copy User</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyPassword(item)}
                      disabled={!payload.password}
                      aria-label={`Copy password for ${item.title}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 rounded-xl border border-line bg-moss/50 hover:bg-moss text-[13px] font-medium text-ink disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {copiedId === `${item.id}-pass` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-text-secondary" />
                      )}
                      <span>Copy Pass</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Vault Category Shortcuts */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Banking & UPI', count: bankCount, icon: Building2, path: '/banking' },
          { label: 'Payment Cards', count: cardCount, icon: CreditCard, path: '/cards' },
          { label: 'Docs & Notes', count: docCount, icon: FileText, path: '/documents' },
          { label: 'Dev & Wallets', count: walletCount, icon: Wallet, path: '/wallets' },
        ].map((cat) => {
          const IconComp = cat.icon;
          return (
            <button
              key={cat.path}
              type="button"
              onClick={() => navigate(cat.path)}
              className="rounded-2xl border border-line bg-card p-3.5 flex items-center justify-between hover:border-accent/40 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <IconComp className="h-4 w-4 text-accent shrink-0" />
                <span className="text-xs font-semibold text-ink truncate">{cat.label}</span>
              </div>
              <span className="font-mono text-xs text-text-secondary tabular-nums">{cat.count}</span>
            </button>
          );
        })}
      </section>

      <AddEditItemModal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open);
          if (!open) setEditingItem(null);
        }}
        defaultType="login"
        editingItem={editingItem}
        onSaved={refreshData}
      />
      <OnboardingTourModal
        open={showTourModal}
        onOpenChange={handleTourOpenChange}
        isDemoMode={isDemoMode}
      />
      <PasswordDetailSheet
        open={showDetail}
        onOpenChange={setShowDetail}
        item={selectedItem}
        onEdit={(item) => {
          setShowDetail(false);
          setEditingItem(item);
          setShowAddModal(true);
        }}
        onDeleted={refreshData}
      />
      <ImportExternalModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        onImportComplete={refreshData}
      />
      <ExportBackupModal open={showExportModal} onOpenChange={setShowExportModal} />
    </div>
  );
}
