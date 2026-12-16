import * as React from 'react';
import { useNavigate } from 'react-router-dom';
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
  CheckCircle2,
  Fingerprint,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { CreateVaultModal } from './CreateVaultModal';
import { ImportBackupModal } from '@/features/backup/ImportBackupModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';

export function WelcomeScreen() {
  const navigate = useNavigate();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [showRestoreModal, setShowRestoreModal] = React.useState(false);
  const [hasVault, setHasVault] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    appVaultService.isVaultCreated().then((exists) => {
      setHasVault(exists);
    });
  }, []);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen page-bg text-ink flex flex-col selection:bg-accent/20">
      {/* Sticky Minimal Top Navbar (64px) */}
      <header className="sticky top-0 z-30 h-16 border-b border-line bg-card/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent border border-accent/25">
              <Shield className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              AegisVault
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-line bg-card text-text-secondary hover:text-ink hover:border-accent/40 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {hasVault ? (
              <Button
                size="sm"
                onClick={() => navigate('/unlock')}
                className="min-h-[44px] px-4 gap-1.5 text-xs font-semibold"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Unlock Vault</span>
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => setShowCreateModal(true)}
                className="min-h-[44px] px-4 gap-1.5 text-xs font-semibold"
              >
                <span>Create Free Vault</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-line bg-card text-text-secondary text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>100% On-Device · Zero Cloud · Argon2id (64 MB, 3 Passes) + XChaCha20</span>
            </span>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-ink text-balance leading-[1.12]">
              One Local Vault for Passwords, Bank PINs &amp; 2FA — Zero Cloud.
            </h1>

            <p className="text-base sm:text-lg text-text-secondary max-w-2xl leading-relaxed">
              One Master Password secures your web logins, live 2FA codes, Indian bank accounts (IFSC, UPI PIN, MPIN, cancelled cheques), cards, and crypto seeds directly on your device.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 w-full sm:w-auto">
              {hasVault ? (
                <Button
                  onClick={() => navigate('/unlock')}
                  className="min-h-[44px] px-7 gap-2 w-full sm:w-auto"
                >
                  <Lock className="h-4 w-4" />
                  <span>Unlock My Vault</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={() => setShowCreateModal(true)}
                  className="min-h-[44px] px-7 gap-2 w-full sm:w-auto"
                >
                  <span>Create My Local Vault</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}

              <button
                type="button"
                onClick={() => setShowRestoreModal(true)}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl text-sm font-medium text-text-secondary hover:text-ink hover:bg-card/70 border border-transparent hover:border-line transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Upload className="h-4 w-4 text-accent" />
                <span>Restore .aegisvault Backup</span>
              </button>
            </div>
          </div>

          {/* Framed Illustrative Dashboard Preview */}
          <div className="mt-12 max-w-4xl mx-auto rounded-2xl border border-line bg-card overflow-hidden shadow-card">
            <div className="px-4 py-2.5 border-b border-line bg-surface-subtle flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-mono text-text-secondary">
                <Lock className="h-3.5 w-3.5 text-accent" />
                <span>personal.aegisvault · Unlocked locally</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 text-[11px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Offline Safe</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line">
              {/* GitHub Login + Live 2FA Preview */}
              <div className="p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center font-display font-bold text-sm">
                      GH
                    </div>
                    <div>
                      <h2 className="font-display font-semibold text-sm text-ink">GitHub</h2>
                      <p className="text-xs text-text-secondary">alex.dev@proton.me</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-line text-[11px] text-text-secondary font-medium">
                    Work
                  </span>
                </div>

                <div className="rounded-xl border border-line bg-moss/60 p-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] text-text-secondary font-medium">Live 2FA Authenticator</p>
                    <p className="font-mono text-xl font-semibold text-accent tabular-nums tracking-wider mt-0.5">
                      482 910
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <svg className="w-8 h-8 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                      <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="3" className="text-line" />
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeDasharray="88"
                        strokeDashoffset="35"
                        strokeLinecap="round"
                        className="text-accent"
                      />
                    </svg>
                    <span className="font-mono text-xs text-text-secondary tabular-nums">18s</span>
                  </div>
                </div>
              </div>

              {/* HDFC Bank Card Preview */}
              <div className="p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-surface-subtle border border-line text-accent flex items-center justify-center">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display font-semibold text-sm text-ink">HDFC Bank · Savings</h2>
                      <p className="font-mono text-xs text-text-secondary tabular-nums">IFSC: HDFC0001204</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 text-[11px] font-medium">
                    Verified
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-line bg-moss/60 p-3">
                    <p className="text-[11px] text-text-secondary">NetBanking IPIN</p>
                    <p className="font-mono text-sm text-ink tabular-nums mt-0.5">••••••••••••</p>
                  </div>
                  <div className="rounded-xl border border-line bg-moss/60 p-3">
                    <p className="text-[11px] text-text-secondary">UPI PIN (6-digit)</p>
                    <p className="font-mono text-sm text-ink tabular-nums mt-0.5">••••••</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Visual Strip */}
        <section className="border-t border-line bg-card/40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-ink text-center mb-8">
              How It Works in 60 Seconds
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Create Local Vault',
                  desc: 'Set one Master Password. Your 256-bit Vault Key is generated and wrapped locally with Argon2id.',
                },
                {
                  step: '02',
                  title: 'Import Chrome / Bitwarden in 30s',
                  desc: 'Bring in logins, 2FA secrets, cards, and notes from 13 password managers with zero server upload.',
                },
                {
                  step: '03',
                  title: 'Autofill Everywhere',
                  desc: 'Unlock with hardware biometrics on Android and autofill apps & browsers with Keystore protection.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-line bg-card p-6 space-y-2">
                  <span className="font-mono text-xs font-semibold text-accent">{item.step}</span>
                  <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3 Focused Feature Spotlights */}
        <section className="border-t border-line">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-line bg-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center">
                  <Key className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold text-ink">
                  Passwords + Built-In 2FA
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  Store unlimited logins with password history, CSPRNG generator, and RFC 6238 TOTP codes with live 30-second countdowns.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center">
                  <Building2 className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold text-ink">
                  Native Indian Financial Suite
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  Dedicated encrypted fields for Bank Accounts, IFSC, MPIN, UPI PIN, masked Aadhaar/PAN, and encrypted cancelled cheque PDFs.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent border border-accent/25 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold text-ink">
                  Zero-Knowledge Cryptography
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  Argon2id (64 MB, 3 passes) + XChaCha20-Poly1305 AEAD, 24-word BIP-39 recovery kit, and portable `.aegisvault` backups.
                </p>
                <div className="flex items-center gap-3 pt-1 text-xs text-emerald-500 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Zero Telemetry
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Fingerprint className="h-3.5 w-3.5" />
                    Keystore Biometrics
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Single-Line Footer */}
      <footer className="border-t border-line bg-card px-4 sm:px-6 py-5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-secondary">
          <div className="flex items-center gap-2 font-medium text-ink">
            <Shield className="h-4 w-4 text-accent" />
            <span>AegisVault · 100% Offline &amp; Zero-Cloud</span>
          </div>

          <div className="flex items-center gap-4">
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
      <ImportBackupModal
        open={showRestoreModal}
        onOpenChange={setShowRestoreModal}
        freshDeviceMode
        onImported={() => navigate('/dashboard')}
      />
    </div>
  );
}
