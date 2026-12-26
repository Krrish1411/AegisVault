import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import {
  Shield,
  Lock,
  ArrowRight,
  Key,
  Building2,
  ShieldCheck,
  Sun,
  Moon,
  Upload,
  Check,
  Copy,
  Eye,
  EyeOff,
  Smartphone,
  Monitor,
  Globe,
  FileSpreadsheet,
  KeyRound,
  Ban,
  HeartHandshake,
  ExternalLink,
  Terminal,
  Cpu,
  Layers,
  CreditCard,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { smoothScrollToElement } from '@/lib/ui/smoothScroll';
import { CreateVaultModal } from './CreateVaultModal';
import {
  PlatformDownloadModal,
  type PlatformDownloadTab,
} from './PlatformDownloadModal';
const ImportBackupModal = React.lazy(() =>
  import('@/features/backup/ImportBackupModal').then((m) => ({
    default: m.ImportBackupModal,
  }))
);
import { AssembleBlock, RevealBlock, ScrollProgressBar, TypewriterHeadline } from '@/ui/motion/VaultMotion';
import { BuyMeCoffeeButton } from '@/ui/components/BuyMeCoffeeButton';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore, type ThemePalette } from '@/state/uiStore';

const PALETTE_DOTS: ReadonlyArray<{ id: ThemePalette; label: string; color: string }> = [
  { id: 'cyan', label: 'Electric Cyan', color: '#0EA5E9' },
  { id: 'proton', label: 'Proton Violet', color: '#8B5CF6' },
  { id: 'indigo', label: 'Indigo Steel', color: '#6366F1' },
  { id: 'pine', label: 'Botanical Pine', color: '#10B981' },
  { id: 'amber', label: 'Warm Amber', color: '#F59E0B' },
  { id: 'slate', label: 'Slate Mono', color: '#64748B' },
];

export function WelcomeScreen() {
  const isNativeMobile = Capacitor.isNativePlatform();
  const navigate = useNavigate();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const themePalette = useUiStore((s) => s.themePalette);
  const setThemePalette = useUiStore((s) => s.setThemePalette);

  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [showRestoreModal, setShowRestoreModal] = React.useState(false);
  const [showDownloadModal, setShowDownloadModal] = React.useState(false);
  const [downloadTab, setDownloadTab] = React.useState<PlatformDownloadTab>('android');
  const [hasVault, setHasVault] = React.useState<boolean | null>(null);
  const [isLaunchingDemo, setIsLaunchingDemo] = React.useState(false);

  const openPlatformTab = (tab: PlatformDownloadTab) => {
    setDownloadTab(tab);
    setShowDownloadModal(true);
  };

  const launchWebEnclave = () => {
    if (hasVault) {
      navigate('/unlock');
    } else {
      setShowCreateModal(true);
    }
  };

  const handleExploreDemo = async () => {
    setIsLaunchingDemo(true);
    try {
      await appVaultService.enterDemoVault();
      navigate('/dashboard');
    } finally {
      setIsLaunchingDemo(false);
    }
  };

  // Interactive Live Preview state
  const [previewSec, setPreviewSec] = React.useState(() => 30 - (Math.floor(Date.now() / 1000) % 30));
  const [previewCopied, setPreviewCopied] = React.useState(false);
  const [previewRevealBank, setPreviewRevealBank] = React.useState(false);

  React.useEffect(() => {
    appVaultService.isVaultCreated().then((exists) => {
      setHasVault(exists);
    });
  }, []);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setPreviewSec(30 - (Math.floor(Date.now() / 1000) % 30));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handlePreviewCopy = () => {
    setPreviewCopied(true);
    setTimeout(() => setPreviewCopied(false), 2000);
  };

  const totpDashOffset = 88 - (88 * previewSec) / 30;

  return (
    <div id="top" className="min-h-screen w-full max-w-full overflow-x-hidden page-bg text-ink flex flex-col selection:bg-accent/20">
      <ScrollProgressBar />

      {/* 1. Sticky Frosted Header (64px + safe-area top) */}
      <header className="sticky top-0 z-40 safe-area-top border-b border-border bg-background/85 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => smoothScrollToElement('top')}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink cursor-pointer"
          >
            <div className="vault-panel flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-accent border-accent/40">
              <Shield className="h-5 w-5" />
            </div>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-ink truncate">
              AegisVault
            </span>
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8 text-sm font-semibold text-text-secondary">
            <button
              type="button"
              onClick={() => smoothScrollToElement('features')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Features
            </button>
            {!isNativeMobile && (
              <button
                type="button"
                onClick={() => smoothScrollToElement('downloads')}
                className="hover:text-ink transition-colors cursor-pointer"
              >
                Downloads
              </button>
            )}
            <button
              type="button"
              onClick={() => smoothScrollToElement('story')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Why I Built It
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl border border-border bg-surface text-text-secondary hover:text-ink hover:border-border-subtle transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div
              role="group"
              aria-label="Accent palette selector"
              className="hidden sm:flex h-11 px-2.5 rounded-xl border border-border bg-surface items-center gap-1.5"
            >
              {PALETTE_DOTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setThemePalette(p.id)}
                  aria-label={`Select ${p.label} palette`}
                  title={p.label}
                  className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${
                    themePalette === p.id ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: p.color }}
                />
              ))}
            </div>

            {hasVault ? (
              <Button
                onClick={() => navigate('/unlock')}
                className="min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Unlock Vault</span>
              </Button>
            ) : (
              <Button
                onClick={() => setShowCreateModal(true)}
                className="min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <span className="sm:hidden">Create Vault</span>
                <span className="hidden sm:inline">Create Free Vault</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full min-w-0">
        {/* 2. Split Institutional Hero (58% Left / 42% Right) */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column (7/12) */}
            <div className="col-span-1 lg:col-span-7 min-w-0 flex flex-col gap-6 anim-fade-up">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { icon: Shield, label: 'Zero Cloud' },
                  { icon: Ban, label: 'Zero Ads' },
                  { icon: HeartHandshake, label: 'Free Forever' },
                ].map((pill) => {
                  const IconComp = pill.icon;
                  return (
                    <span
                      key={pill.label}
                      className="vault-panel inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-semibold text-ink"
                    >
                      <IconComp className="h-3.5 w-3.5 text-accent" />
                      <span>{pill.label}</span>
                    </span>
                  );
                })}
              </div>

              <TypewriterHeadline
                text="Your passwords & bank PINs, "
                accentText="locked strictly on your device."
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.12] text-balance min-h-[2.4em]"
              />

              <p className="text-base text-text-secondary max-w-xl leading-relaxed">
                Store logins, live 2FA codes, Indian bank accounts (IFSC, UPI PIN, MPIN, cheques), cards, and crypto keys in one offline vault. No accounts, no subscriptions, no cloud leaks.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {hasVault ? (
                  <Button
                    onClick={() => navigate('/unlock')}
                    className="h-12 w-full sm:w-auto justify-center px-6 gap-2 text-sm font-semibold"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Unlock My Vault</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    onClick={() => setShowCreateModal(true)}
                    className="h-12 w-full sm:w-auto justify-center px-6 gap-2 text-sm font-semibold"
                  >
                    <span>Create My Local Vault</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRestoreModal(true)}
                  className="vault-panel h-12 w-full sm:w-auto justify-center px-5 gap-2 text-sm font-semibold"
                >
                  <Upload className="h-4 w-4 text-accent" />
                  <span>Restore Backup File (.aegisvault)</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleExploreDemo}
                  isLoading={isLaunchingDemo}
                  className="h-12 w-full sm:w-auto justify-center px-5 gap-2 text-sm font-semibold text-accent hover:bg-accent/10 border border-accent/30"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Explore Demo Vault (No Password)</span>
                </Button>
              </div>
            </div>

            {/* Right Column (5/12): Playable Live Vault Preview */}
            <div className="col-span-1 lg:col-span-5 min-w-0 anim-fade-up">
              <div className="vault-panel rounded-2xl overflow-hidden">
                {/* Preview Top Status Bar */}
                <div className="px-4 sm:px-5 py-3.5 bg-surface-elevated/70 border-b border-border flex items-center gap-2.5">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span
                      className="font-mono text-xs sm:text-[13px] text-ink leading-snug block break-words"
                      title="Only checks GitHub for app updates & developer notices (can be turned off in Settings)."
                    >
                      Stored on this device · No account · No tracking
                    </span>
                    <span className="text-[11px] text-text-secondary leading-snug block mt-0.5">
                      *Only checks GitHub for updates &amp; notices (toggleable in Settings)
                    </span>
                  </div>
                </div>

                {/* Interactive Rows */}
                <div className="p-3.5 sm:p-5 flex flex-col gap-3.5">
                  {/* Row 1: GitHub + Live 2FA */}
                  <div className="rounded-xl bg-background border border-border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/30 flex items-center justify-center font-display font-bold text-sm shrink-0">
                        GH
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-ink truncate">GitHub</p>
                        <p className="text-[13px] text-text-secondary truncate">krrish@dev</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-7 h-7 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                          <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="3" className="text-border" />
                          <circle
                            cx="18"
                            cy="18"
                            r="14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeDasharray="88"
                            strokeDashoffset={totpDashOffset}
                            strokeLinecap="round"
                            className={previewSec < 4 ? 'text-rose-500' : previewSec < 7 ? 'text-amber-500' : 'text-accent'}
                          />
                        </svg>
                        <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                          482 910
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handlePreviewCopy}
                        className={`min-h-[36px] px-2.5 rounded-lg border text-[13px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          previewCopied
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                            : 'bg-surface border-border text-ink hover:border-accent/40'
                        }`}
                      >
                        {previewCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{previewCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Row 2: HDFC NetBanking */}
                  <div className="rounded-xl bg-background border border-border p-3.5 sm:p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30 flex items-center justify-center shrink-0">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-ink truncate">
                          HDFC NetBanking
                        </p>
                        <p className="font-mono text-[13px] text-text-secondary tabular-nums truncate">
                          {previewRevealBank ? 'HDFC0001234 · Demo Only' : 'IFSC: •••••• · UPI: ••••••'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewRevealBank((v) => !v)}
                      aria-label={previewRevealBank ? 'Hide sample bank details' : 'Reveal sample bank details'}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-border bg-surface text-text-secondary hover:text-ink hover:border-accent/40 transition-colors cursor-pointer"
                    >
                      {previewRevealBank ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="px-4 sm:px-5 py-3 border-t border-border bg-surface-subtle text-xs sm:text-[13px] font-mono text-text-secondary flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span>Auto-clears clipboard</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {isNativeMobile ? 'Hardware Biometrics Ready' : 'Local Browser Storage · Offline'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Plain-English "Everything You Need" 6-Card Bento */}
        <section id="features" className="border-t border-border bg-surface/35">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <AssembleBlock direction="up">
              <div className="max-w-2xl mb-10 space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
                  Everything Inside AegisVault, Without the Cloud
                </h2>
                <p className="text-sm sm:text-base text-text-secondary">
                  29 specialized vault templates, linked Indian banking hubs, live 2FA, and hardware biometrics — all encrypted locally on your device.
                </p>
              </div>
            </AssembleBlock>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  {
                    icon: Key,
                    title: 'Passwords, Live 2FA & Security Audit',
                    desc: 'Unlimited logins with a built-in RFC 6238 TOTP authenticator, password generator, local reuse/weakness audit, and auto-clearing clipboard.',
                  },
                  {
                    icon: Building2,
                    title: 'Linked Indian Banking Hub',
                    desc: 'Attach NetBanking, Debit/Credit Cards, UPI PINs, and ATM PINs directly under each Bank Account — plus IFSC, Demat, and masked PAN/Aadhaar.',
                  },
                  {
                    icon: Layers,
                    title: 'Multiple Vaults & Split-Screen Notes',
                    desc: 'Separate Personal, Work, or Family vaults with instant switching, custom encrypted item ordering, keyboard shortcuts (⌘K), and WCAG auto-contrast themes.',
                  },
                  {
                    icon: Smartphone,
                    title: 'Android Biometric Autofill & Desktop',
                    desc: 'Hardware Keystore CryptoObject + Fingerprint autofill on Android, native Tauri v2 Desktop (OS Keyring + SQLite), and Chromium-based & Firefox WXT extensions.',
                  },
                  {
                    icon: FileSpreadsheet,
                    title: '30-Second Import & Step-Up Export',
                    desc: '1-click local import from Chromium-based browsers, Bitwarden, 1Password, KeePass, CSV, or JSON — plus Master Password–gated .aegisvault encrypted backups & safe CSV export.',
                  },
                  {
                    icon: KeyRound,
                    title: '24-Word Offline Recovery Kit',
                    desc: 'BIP-39 recovery phrase with randomized verification so you can always recover your vault offline even if you forget your master password.',
                  },
                ].map((card, idx) => {
                  const IconComp = card.icon;
                  return (
                    <AssembleBlock
                      key={card.title}
                      direction="up"
                      delayMs={Math.min(idx * 65, 260)}
                    >
                      <div className="vault-panel rounded-2xl p-6 space-y-3 h-full">
                        <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center">
                          <IconComp className="h-5 w-5" />
                        </div>
                        <h3 className="font-display text-base font-bold text-ink">{card.title}</h3>
                        <p className="text-sm text-text-secondary leading-relaxed">{card.desc}</p>
                      </div>
                    </AssembleBlock>
                  );
                })}
              </div>

              {/* Inside the Vault — Complete 29-Template Capability Strip */}
              <div className="vault-panel rounded-2xl p-6 sm:p-8 mt-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-accent font-semibold block">
                      INSIDE THE VAULT · 29 TEMPLATES
                    </span>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-ink">
                      Built for Real Life, Not Just Website Logins
                    </h3>
                  </div>
                  <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[11px] font-mono border border-border bg-surface-subtle text-text-secondary shrink-0">
                    100% Offline · Argon2id + XChaCha20
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6 pt-6 border-t border-border/70">
                  {[
                    {
                      icon: CreditCard,
                      title: 'Banking & Finance',
                      bullets: [
                        'Linked Bank Account Hub',
                        'NetBanking, UPI ID & MPIN',
                        'Credit/Debit Cards & ATM PIN',
                        'Demat, Loans, Insurance & Crypto Seed Phrases',
                      ],
                    },
                    {
                      icon: Key,
                      title: 'Logins & 2FA',
                      bullets: [
                        'Website & App Passwords',
                        'Live 6-Digit TOTP Authenticator',
                        'Custom Password & Passphrase Generator',
                        'Offline Reuse, Weak & Stale Password Audit',
                      ],
                    },
                    {
                      icon: FileText,
                      title: 'Identity & Docs',
                      bullets: [
                        'Masked PAN & Aadhaar Cards',
                        'Passport, Driving License & Voter ID',
                        'API Keys, SSH Keys & Server Credentials',
                        'Encrypted Secure Notes & File Attachments',
                      ],
                    },
                    {
                      icon: SlidersHorizontal,
                      title: 'Control & Privacy',
                      bullets: [
                        'Multi-Vault Switcher & Custom Ordering',
                        'Passwordless RAM-Only Demo Mode',
                        'Step-Up Password–Gated CSV & .aegisvault Export',
                        'Custom Accent Picker with WCAG >= 4.5:1 Contrast',
                      ],
                    },
                  ].map((group) => {
                    const GroupIcon = group.icon;
                    return (
                      <div key={group.title} className="space-y-3">
                        <div className="flex items-center gap-2 text-ink font-display text-sm font-bold">
                          <GroupIcon className="h-4 w-4 text-accent shrink-0" />
                          <span>{group.title}</span>
                        </div>
                        <ul className="space-y-2">
                          {group.bullets.map((bullet) => (
                            <li
                              key={bullet}
                              className="flex items-start gap-2 text-xs text-text-secondary leading-relaxed"
                            >
                              <Check className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 pt-5 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm text-text-secondary">
                    Want to explore all 29 templates, Linked Bank Hub, and 2-pane inspector right now? Zero signup required.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExploreDemo}
                    isLoading={isLaunchingDemo}
                    className="gap-1.5 shrink-0"
                  >
                    <span>Try Live Demo Vault</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
          </div>
        </section>

        {/* 4. Platform Download Hub (hidden on native Android) */}
        {!isNativeMobile && (
        <section id="downloads" className="border-t border-border">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <AssembleBlock direction="up">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                <div className="max-w-2xl space-y-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
                    Platform Download Hub
                  </h2>
                  <p className="text-sm sm:text-base text-text-secondary">
                    GitHub Releases builds for Android, Linux, Windows, iOS/macOS PWA, and Browser Extensions — or use it right here in your browser.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={launchWebEnclave}
                  className="gap-2 shrink-0 min-h-[44px]"
                >
                  <Globe className="h-4 w-4" />
                  <span>Open in this browser</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </AssembleBlock>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {(
                  [
                    {
                      tab: 'android' as PlatformDownloadTab,
                      icon: Smartphone,
                      title: 'Android (.apk)',
                      desc: 'Biometric Autofill + Offline SQLite · Manifest & Safety Audit',
                      cta: 'Safety Check & APK',
                    },
                    {
                      tab: 'linux' as PlatformDownloadTab,
                      icon: Terminal,
                      title: 'Linux (.pkg.tar.zst / .deb / .rpm)',
                      desc: 'Lightweight Tauri v2 (~40 MB RAM) + OS Keyring',
                      cta: 'Linux Bundles',
                    },
                    {
                      tab: 'windows' as PlatformDownloadTab,
                      icon: Monitor,
                      title: 'Windows (.msi / .exe)',
                      desc: 'Credential Locker + Offline SQLite Desktop App',
                      cta: 'Windows Installer',
                    },
                    {
                      tab: 'apple' as PlatformDownloadTab,
                      icon: Globe,
                      title: 'iOS & macOS (PWA)',
                      desc: 'Safari Add to Home Screen / Dock · Zero Install',
                      cta: 'Install steps',
                    },
                    {
                      tab: 'extension' as PlatformDownloadTab,
                      icon: Cpu,
                      title: 'Browser Extension',
                      desc: 'Chromium-based browsers (MV3) & Firefox Autofill Guide',
                      cta: 'Install Guide & Zip',
                    },
                  ] as const
                ).map((item, idx) => {
                  const IconComp = item.icon;
                  return (
                    <AssembleBlock
                      key={item.tab}
                      direction="up"
                      delayMs={Math.min(idx * 65, 260)}
                    >
                      <div className="vault-panel rounded-2xl p-5 flex flex-col justify-between gap-5 h-full">
                        <div className="space-y-2.5">
                          <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center">
                            <IconComp className="h-5 w-5" />
                          </div>
                          <h3 className="font-display text-base font-bold text-ink">{item.title}</h3>
                          <p className="text-[13px] text-text-secondary leading-relaxed">{item.desc}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => openPlatformTab(item.tab)}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl border border-border bg-background hover:border-accent/40 text-[13px] font-semibold text-ink transition-colors cursor-pointer"
                        >
                          <span>{item.cta}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-accent shrink-0" />
                        </button>
                      </div>
                    </AssembleBlock>
                  );
                })}
              </div>
          </div>
        </section>
        )}

        {/* 5. "Why I Built AegisVault" Founder Story + Buy Me a Coffee */}
        <section id="story" className="border-t border-border bg-surface/35">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <RevealBlock>
              <div className="vault-panel rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <span className="inline-flex items-center gap-2 text-[13px] font-mono text-accent font-semibold">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Why I Built AegisVault</span>
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
                    Built for real people who are tired of cloud breaches and paywalls.
                  </h2>
                  <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
                    I built AegisVault because every mainstream password manager either stores your vault on someone else&apos;s cloud server, locks basic features behind monthly subscriptions, or completely ignores Indian banking realities like IFSC codes, UPI PINs, MPINs, and cancelled cheque scans.
                  </p>
                  <p className="text-sm sm:text-base text-ink font-semibold">
                    Zero servers. Zero tracking. Free forever.
                  </p>
                </div>

                <div className="lg:col-span-4 flex flex-col items-stretch sm:items-start lg:items-end gap-3">
                  <BuyMeCoffeeButton className="w-full sm:w-auto" />
                  <a
                    href="https://github.com/krrish1411/AegisVault"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-border bg-background hover:border-accent/40 text-sm font-semibold text-ink transition-colors w-full sm:w-auto"
                  >
                    <span>View Source on GitHub</span>
                    <ExternalLink className="h-4 w-4 text-text-secondary" />
                  </a>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>
      </main>

      {/* 6. Minimal Footer */}
      <footer className="border-t border-border bg-surface px-4 sm:px-6 py-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-text-secondary">
          <div className="flex items-center gap-2 font-medium text-ink">
            <Shield className="h-4 w-4 text-accent" />
            <span>AegisVault · Built by Krish Patel · 100% Offline &amp; Zero-Cloud</span>
          </div>

          <div className="flex items-center gap-4 text-[13px]">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="hover:text-accent transition-colors cursor-pointer min-h-[36px]"
            >
              Create Vault
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => navigate('/unlock')}
              className="hover:text-accent transition-colors cursor-pointer min-h-[36px]"
            >
              Unlock
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setShowRestoreModal(true)}
              className="hover:text-accent transition-colors cursor-pointer min-h-[36px]"
            >
              Restore Backup
            </button>
          </div>
        </div>
      </footer>

      <CreateVaultModal open={showCreateModal} onOpenChange={setShowCreateModal} />
      <PlatformDownloadModal
        open={showDownloadModal}
        onOpenChange={setShowDownloadModal}
        initialTab={downloadTab}
        onLaunchWebEnclave={launchWebEnclave}
      />
      {showRestoreModal && (
        <React.Suspense fallback={null}>
          <ImportBackupModal
            open={showRestoreModal}
            onOpenChange={setShowRestoreModal}
            freshDeviceMode
            onImported={() => navigate('/dashboard')}
          />
        </React.Suspense>
      )}
    </div>
  );
}
