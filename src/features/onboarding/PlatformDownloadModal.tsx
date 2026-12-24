import * as React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  Monitor,
  Globe,
  Terminal,
  Cpu,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Lock,
} from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { useUiStore } from '@/state/uiStore';

export type PlatformDownloadTab = 'android' | 'linux' | 'windows' | 'apple' | 'extension';

export interface PlatformDownloadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab: PlatformDownloadTab;
  onLaunchWebEnclave: () => void;
}

const RELEASES_URL = 'https://github.com/Krrish1411/AegisVault/releases/latest';
const ACTIONS_URL = 'https://github.com/Krrish1411/AegisVault/actions';
const NETWORK_GUARD_URL =
  'https://github.com/Krrish1411/AegisVault/blob/main/src/lib/network/networkGuard.ts';
const VIRUSTOTAL_URL = 'https://www.virustotal.com/gui/home/upload';

export function PlatformDownloadModal({
  open,
  onOpenChange,
  initialTab,
  onLaunchWebEnclave,
}: PlatformDownloadModalProps) {
  const [activeTab, setActiveTab] = React.useState<PlatformDownloadTab>(initialTab);
  const [copiedCmd, setCopiedCmd] = React.useState<string | null>(null);
  const addToast = useUiStore((s) => s.addToast);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setCopiedCmd(null);
    }
  }, [open, initialTab]);

  const handleCopyCommand = async (key: string, cmd: string) => {
    await webClipboard.writeText(cmd, { autoClearMs: 0 });
    setCopiedCmd(key);
    addToast({
      title: 'Command Copied',
      description: 'Verification / install command copied to clipboard.',
      variant: 'default',
    });
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  const tabs: { id: PlatformDownloadTab; label: string; icon: React.ReactNode }[] = [
    { id: 'android', label: 'Android APK', icon: <Smartphone className="h-3.5 w-3.5" /> },
    { id: 'linux', label: 'Linux', icon: <Terminal className="h-3.5 w-3.5" /> },
    { id: 'windows', label: 'Windows', icon: <Monitor className="h-3.5 w-3.5" /> },
    { id: 'apple', label: 'iOS & macOS PWA', icon: <Globe className="h-3.5 w-3.5" /> },
    { id: 'extension', label: 'Browser Extension', icon: <Cpu className="h-3.5 w-3.5" /> },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Download & Verify AegisVault"
      description="Every file is built on GitHub from the public code. Check its checksum before you install, or use the app in your browser."
      size="3xl"
    >
      <div className="space-y-5 pt-1">
        {/* Platform Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-accent text-accent-foreground shadow-xs'
                  : 'bg-background text-text-secondary border border-border hover:text-ink'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* 1. ANDROID SAFETY, ANTIVIRUS & MANIFEST AUDIT MODAL (Modelled after Screenshot) */}
        {activeTab === 'android' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-[13px] text-ink">
              <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Sideload Safety &amp; Zero-Telemetry Audit Before You Install
                </div>
                <p className="text-text-secondary leading-relaxed">
                  Open-source APKs downloaded from GitHub Releases outside Google Play trigger Android&apos;s generic &ldquo;Install unknown apps / Play Protect&rdquo; prompt. Review the cryptographic, virus-scan, and manifest proofs below before installing:
                </p>
              </div>
            </div>

            {/* 4-Card Trust Proof Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Card 1: Antivirus Audit */}
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Antivirus Audit</span>
                  </span>
                  <Badge variant="success" className="text-xs font-mono">
                    70+ Engines
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-ink">
                  VirusTotal Security Verification
                </h3>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  You can inspect any downloaded APK across 70+ engines (Kaspersky, Bitdefender, Microsoft Defender, ESET) before sideloading. Zero malware, zero adware, zero tracking SDKs.
                </p>
                <a
                  href={VIRUSTOTAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"
                >
                  <span>Verify APK on VirusTotal</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Card 2: Cryptographic Integrity */}
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <Lock className="h-4 w-4" />
                    <span>Cryptographic Integrity</span>
                  </span>
                  <Badge variant="accent" className="text-xs font-mono">
                    SHA-256
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-ink">
                  Check your download
                </h3>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  Check that the APK you downloaded matches the checksum in SHA256SUMS.txt on the same release:
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                  <code className="text-xs font-mono text-ink truncate">
                    sha256sum AegisVault_*_Android.apk
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCommand('apk-sha', 'sha256sum AegisVault_*_Android.apk')
                    }
                    aria-label="Copy SHA-256 check command"
                    className="p-1.5 rounded-md text-text-secondary hover:text-ink hover:bg-surface-elevated cursor-pointer shrink-0"
                  >
                    {copiedCmd === 'apk-sha' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Card 3: Zero Invasive Permissions */}
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Zero Invasive Permissions</span>
                  </span>
                  <Badge variant="outline" className="text-xs font-mono">
                    Strict Sandbox
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-ink">
                  Transparent Android Manifest Audit
                </h3>
                <ul className="space-y-1.5 text-[13px] text-text-secondary">
                  <li className="flex items-center gap-2">
                    <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span><strong className="text-ink">No Camera</strong> or Video inspection</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span><strong className="text-ink">No Microphone</strong> or Audio recording</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span><strong className="text-ink">No GPS / Location</strong> tracking</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span><strong className="text-ink">No SMS, Contacts, or Phone</strong> access</span>
                  </li>
                  <li className="flex items-center gap-2 pt-0.5 text-emerald-400 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Only Biometrics, Autofill Framework &amp; Local SQLite</span>
                  </li>
                </ul>
              </div>

              {/* Card 4: Zero Telemetry */}
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Globe className="h-4 w-4" />
                    <span>Zero Telemetry</span>
                  </span>
                  <Badge variant="warning" className="text-xs font-mono">
                    Open source
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-ink">
                  What the app connects to
                </h3>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  Zero analytics pixels, zero crash-reporting servers, zero cloud vault sync. <code className="font-mono text-xs text-ink">networkGuard.ts</code> blocks every request except these: update checks on GitHub (on by default, you can turn them off in Settings), and the sync server you choose.
                </p>
                <a
                  href={NETWORK_GUARD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"
                >
                  <span>Audit networkGuard.ts on GitHub</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Download CTA Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-text-secondary">
                Published via <span className="font-mono text-ink">Krrish1411/AegisVault</span> releases (tag <code className="font-mono text-accent">v*</code>) &amp; Actions artifacts.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={ACTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-border bg-background hover:border-accent/40 text-[13px] font-semibold text-ink transition-colors"
                >
                  <span>CI Build Artifacts</span>
                  <ExternalLink className="h-3.5 w-3.5 text-text-secondary" />
                </a>
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-foreground text-[13px] font-bold transition-colors"
                >
                  <span>Continue to GitHub Releases (.apk)</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Bottom Callout Banner matching Screenshot */}
            <div className="rounded-xl border border-accent/35 bg-accent/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-ink flex items-center gap-2">
                  <Globe className="h-4 w-4 text-accent shrink-0" />
                  <span>Hesitant about installing APKs? Use the 1-Tap Sandboxed PWA Option!</span>
                </div>
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  Run AegisVault directly inside Chromium-based browsers (Brave, Edge, Vivaldi, etc.) or Safari with hardware-isolated IndexedDB encryption and zero device file access.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onLaunchWebEnclave();
                }}
                className="gap-2 shrink-0 min-h-[44px]"
              >
                <span>Open in this browser</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* 2. LINUX DESKTOP (Tauri v2 Workflow Bundles) */}
        {activeTab === 'linux' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-background/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-ink">
                  Linux Desktop (Tauri v2 · ~40 MB RAM)
                </h3>
                <Badge variant="accent" className="font-mono text-xs">
                  x86_64 · ubuntu-22.04 CI
                </Badge>
              </div>
              <p className="text-[13px] text-text-secondary leading-relaxed">
                Our <code className="font-mono text-xs text-ink">.github/workflows/desktop-build.yml</code> workflow uses <code className="font-mono text-xs text-ink">targets: &quot;all&quot;</code> to bundle native packages backed by Linux Secret Service (<code className="font-mono text-xs text-ink">libsecret</code> / GNOME Keyring / KWallet) and offline SQLite:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    ext: '.pkg.tar.zst',
                    title: 'Arch / CachyOS / Manjaro (Recommended)',
                    desc: 'Native ~5 MB package using system WebKitGTK 4.1, Wayland & libsecret.',
                    cmd: 'sudo pacman -U ./AegisVault*_Arch_Linux_x86_64.pkg.tar.zst',
                    key: 'linux-arch',
                  },
                  {
                    ext: '.deb',
                    title: 'Debian / Ubuntu / Mint (Recommended)',
                    desc: 'Native ~5.7 MB APT package with desktop launcher integration.',
                    cmd: 'sudo apt install ./AegisVault*_Linux_amd64.deb',
                    key: 'linux-deb',
                  },
                  {
                    ext: '.rpm',
                    title: 'Fedora / RHEL / openSUSE (Recommended)',
                    desc: 'Native ~5.7 MB RPM package compiled directly by Tauri bundler.',
                    cmd: 'sudo dnf install ./AegisVault*_Linux_x86_64.rpm',
                    key: 'linux-rpm',
                  },
                  {
                    ext: '.AppImage (Fallback Only)',
                    title: 'Other Distros — Fallback Only',
                    desc: 'Portable ~80 MB bundle for non-Arch/Debian/Fedora distros. Prefer native packages above for best speed.',
                    cmd: 'chmod +x AegisVault*_FALLBACK_ONLY.AppImage && ./AegisVault*_FALLBACK_ONLY.AppImage',
                    key: 'linux-appimage',
                  },
                ].map((pkg) => (
                  <div
                    key={pkg.ext}
                    className="rounded-xl border border-border bg-surface p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <Badge variant="outline" className="font-mono text-xs text-accent">
                        {pkg.ext}
                      </Badge>
                      <div className="text-sm font-bold text-ink">{pkg.title}</div>
                      <p className="text-xs text-text-secondary leading-relaxed">{pkg.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyCommand(pkg.key, pkg.cmd)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-border bg-background text-left text-xs font-mono text-ink hover:border-accent/40 cursor-pointer"
                    >
                      <span className="truncate">{pkg.cmd}</span>
                      {copiedCmd === pkg.key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-text-secondary shrink-0" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <a
                  href={ACTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-border bg-surface hover:border-accent/40 text-[13px] font-semibold text-ink transition-colors"
                >
                  <span>View Workflow Runs</span>
                  <ExternalLink className="h-3.5 w-3.5 text-text-secondary" />
                </a>
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-foreground text-[13px] font-bold transition-colors"
                >
                  <span>Download Linux Builds on GitHub Releases</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* 3. WINDOWS DESKTOP */}
        {activeTab === 'windows' && (
          <div className="rounded-xl border border-border bg-background/80 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink">
                Windows 10 / 11 Desktop (Tauri v2)
              </h3>
              <Badge variant="accent" className="font-mono text-xs">
                .msi / .exe · Windows Credential Manager
              </Badge>
            </div>
            <p className="text-[13px] text-text-secondary leading-relaxed">
              Native WebView2 desktop client with Windows Credential Locker integration and encrypted SQLite vault storage (<code className="font-mono text-xs text-ink">.github/workflows/desktop-build.yml</code>).
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onLaunchWebEnclave();
                }}
                className="gap-2"
              >
                <span>Or open in this browser</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-foreground text-[13px] font-bold transition-colors"
              >
                <span>Download Windows (.msi / .exe)</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* 4. iOS & macOS SANDBOXED PWA + WEB ENCLAVE */}
        {activeTab === 'apple' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <Badge variant="accent" className="font-mono text-xs">
                  iPhone &amp; iPad (Safari PWA)
                </Badge>
                <h3 className="text-sm font-bold text-ink">Install Offline on iOS / iPadOS</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-text-secondary leading-relaxed">
                  <li>Open AegisVault in <strong className="text-ink">Safari</strong> on iPhone or iPad.</li>
                  <li>Tap the <strong className="text-ink">Share</strong> button in the bottom bar.</li>
                  <li>Choose <strong className="text-ink">Add to Home Screen</strong>.</li>
                  <li>Launch from your Home Screen — works 100% offline with local IndexedDB &amp; Service Worker caching.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <Badge variant="accent" className="font-mono text-xs">
                  macOS (Apple Silicon &amp; Intel)
                </Badge>
                <h3 className="text-sm font-bold text-ink">Add to macOS Dock (Zero Unsigned .dmg)</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-text-secondary leading-relaxed">
                  <li>In <strong className="text-ink">Safari (macOS Sonoma+)</strong>, click <strong className="text-ink">File → Add to Dock…</strong></li>
                  <li>Or in <strong className="text-ink">Chromium-based browsers (Brave, Edge, Vivaldi, etc.)</strong>, click the <strong className="text-ink">Install AegisVault App</strong> icon in the address bar.</li>
                  <li>Runs isolated inside the browser hardware sandbox with zero cloud sync and instant <code className="font-mono text-xs">.aegisvault</code> portability.</li>
                </ol>
              </div>
            </div>

            <div className="rounded-xl border border-accent/35 bg-accent/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-ink">
                  Use it right here in your browser
                </div>
                <p className="text-[13px] text-text-secondary">
                  Start creating or unlocking your local Argon2id + XChaCha20 vault immediately.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onLaunchWebEnclave();
                }}
                className="gap-2 shrink-0 min-h-[44px]"
              >
                <span>Open in this browser</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* 5. BROWSER EXTENSION INSTALL GUIDE */}
        {activeTab === 'extension' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <Badge variant="accent" className="font-mono text-xs">
                  Chromium-based browsers (MV3)
                </Badge>
                <h3 className="text-sm font-bold text-ink">Install Chromium Extension</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-text-secondary leading-relaxed">
                  <li>Download and unzip the <code className="font-mono text-xs text-ink">chrome-mv3</code> release bundle from GitHub Releases.</li>
                  <li>Open <code className="font-mono text-xs text-ink">chrome://extensions</code> (or <code className="font-mono text-xs text-ink">brave://extensions</code>).</li>
                  <li>Enable <strong className="text-ink">Developer mode</strong> in the top-right corner.</li>
                  <li>Click <strong className="text-ink">Load unpacked</strong> and select the <code className="font-mono text-xs text-ink">chrome-mv3</code> folder.</li>
                  <li>Open the AegisVault toolbar popup and import your encrypted <code className="font-mono text-xs text-ink">.aegisvault</code> backup.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
                <Badge variant="outline" className="font-mono text-xs">
                  Firefox (MV2 Bundle)
                </Badge>
                <h3 className="text-sm font-bold text-ink">Install Firefox Extension</h3>
                <ol className="list-decimal list-inside space-y-1.5 text-[13px] text-text-secondary leading-relaxed">
                  <li>Download and extract the <code className="font-mono text-xs text-ink">firefox-mv2</code> release folder.</li>
                  <li>Navigate to <code className="font-mono text-xs text-ink">about:debugging#/runtime/this-firefox</code>.</li>
                  <li>Click <strong className="text-ink">Load Temporary Add-on…</strong></li>
                  <li>Select <code className="font-mono text-xs text-ink">manifest.json</code> inside the <code className="font-mono text-xs text-ink">firefox-mv2</code> folder.</li>
                  <li>All crypto &amp; 2FA logic runs offline in RAM using AegisVault&apos;s shared cryptographic core.</li>
                </ol>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-text-secondary">
                Building locally from source: <code className="font-mono text-ink">cd extension &amp;&amp; npm run build</code>
              </div>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-foreground text-[13px] font-bold transition-colors"
              >
                <span>Open GitHub Releases</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
