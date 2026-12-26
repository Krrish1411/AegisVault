import {
  Shield,
  HardDrive,
  Cpu,
  WifiOff,
  AlertTriangle,
  Sparkles,
  Trash2,
  Keyboard,
  RotateCcw,
  Edit3,
  Compass,
  ArrowRight,
  ExternalLink,
  MessageSquarePlus,
  Bell,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { Input } from '@/ui/primitives/Input';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import { BuyMeACoffeeButton } from '@/ui/primitives/BuyMeACoffeeButton';
import {
  CURRENT_APP_VERSION,
  setBackgroundGithubSyncEnabled,
} from '@/lib/updates/githubNoticeService';
import { formatShortcut, type ShortcutAction } from '@/domain/shortcuts/shortcutEngine';

interface SystemSettingsSectionProps {
  supportsKeyboardShortcuts: boolean;
  isTauriDesktop: boolean;
  isAndroidNative: boolean;
  shortcuts: ShortcutAction[];
  primaryVaultNameInput: string;
  isRenamingPrimary: boolean;
  bgGithubSync: boolean;
  isCheckingUpdates: boolean;
  onResetShortcuts: () => void;
  onStartEditShortcut: (sc: ShortcutAction) => void;
  onPrimaryVaultNameChange: (val: string) => void;
  onRenamePrimaryVault: () => void;
  onOpenTour: () => void;
  onSetBgGithubSync: (next: boolean) => void;
  onOpenDeveloperNotice: () => void;
  onCheckUpdates: () => void;
  onOpenTrash: () => void;
  onOpenClearData: () => void;
  onOpenPurgeVault: () => void;
  onNavigateWelcome: () => void;
}

export function SystemSettingsSection({
  supportsKeyboardShortcuts,
  isTauriDesktop,
  isAndroidNative,
  shortcuts,
  primaryVaultNameInput,
  isRenamingPrimary,
  bgGithubSync,
  isCheckingUpdates,
  onResetShortcuts,
  onStartEditShortcut,
  onPrimaryVaultNameChange,
  onRenamePrimaryVault,
  onOpenTour,
  onSetBgGithubSync,
  onOpenDeveloperNotice,
  onCheckUpdates,
  onOpenTrash,
  onOpenClearData,
  onOpenPurgeVault,
  onNavigateWelcome,
}: SystemSettingsSectionProps) {
  return (
    <>
      {/* Dynamic Keyboard Shortcuts Management (Desktop & Web only) */}
      {supportsKeyboardShortcuts && (
        <Card className="vault-panel border-border bg-surface">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="h-5 w-5 text-accent" />
                <CardTitle className="text-base font-semibold">Keyboard Shortcuts & Hotkeys</CardTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onResetShortcuts}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Defaults</span>
              </Button>
            </div>
            <CardDescription className="text-xs">
              Customize hotkeys for navigation, global search, and instant emergency locking.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="rounded-xl border border-line bg-card divide-y divide-line overflow-hidden shadow-xs">
              {shortcuts.map((sc) => {
                const keys = formatShortcut(sc.currentKey);
                return (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-moss/40 transition-colors"
                  >
                    <div className="space-y-0.5 min-w-0 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-ink">{sc.title}</span>
                        <span className="text-[10px] font-mono text-ink/40 uppercase">
                          {sc.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink/55 truncate">
                        {sc.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-1">
                        {keys.map((k, i) => (
                          <kbd
                            key={i}
                            className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-line bg-moss px-1.5 font-mono text-[10px] font-bold text-ink shadow-xs"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onStartEditShortcut(sc)}
                        className="h-7 px-2 text-xs text-accent hover:text-accent font-medium cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5 mr-1" />
                        <span>Edit</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Security Diagnostics & Information */}
      <Card className="border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Security Architecture & Audit</CardTitle>
            <Badge variant="success">SAIF Compliant</Badge>
          </div>
          <CardDescription className="text-xs">
            Verified cryptographic specifications and privacy guarantees.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
              <div className="flex items-center gap-2 text-text-primary font-medium">
                <Cpu className="h-4 w-4 text-accent" />
                <span>Key Derivation (KDF)</span>
              </div>
              <p className="text-text-secondary">Argon2id (64MB memory-hard)</p>
            </div>

            <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
              <div className="flex items-center gap-2 text-text-primary font-medium">
                <Shield className="h-4 w-4 text-accent" />
                <span>Primary Vault Cipher</span>
              </div>
              <p className="text-text-secondary">XChaCha20-Poly1305 IETF (256-bit)</p>
            </div>

            <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
              <div className="flex items-center gap-2 text-text-primary font-medium">
                <HardDrive className="h-4 w-4 text-accent" />
                <span>Storage Engine</span>
              </div>
              <p className="text-text-secondary">
                {isTauriDesktop
                  ? 'Local Encrypted SQLite Storage (Desktop)'
                  : isAndroidNative
                    ? 'Local Native SQLite + Android Keystore'
                    : 'Local IndexedDB Storage Port'}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
              <div className="flex items-center gap-2 text-text-primary font-medium">
                <WifiOff className="h-4 w-4 text-accent" />
                <span>Network Policy</span>
              </div>
              <p className="text-text-secondary">0 requests / strictly offline</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vault Identity, 3-Step Tour & Developer Contact */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Vault Name &amp; Guided Tour</CardTitle>
            <Badge variant="outline">v{CURRENT_APP_VERSION}</Badge>
          </div>
          <CardDescription className="text-xs">
            Rename your primary vault or replay the 3-step onboarding walkthrough anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 p-4 rounded-lg border border-border bg-surface-subtle">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-text-primary">Primary Vault Name</label>
              <Input
                value={primaryVaultNameInput}
                onChange={(e) => onPrimaryVaultNameChange(e.target.value)}
                placeholder="Personal Vault"
                disabled={isRenamingPrimary}
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              isLoading={isRenamingPrimary}
              disabled={!primaryVaultNameInput.trim()}
              onClick={onRenamePrimaryVault}
            >
              Save Vault Name
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-border bg-surface-subtle">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-text-primary flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-accent" />
                <span>3-Step Product Tour</span>
              </div>
              <p className="text-xs text-text-secondary">
                Reopen the quick walkthrough for vault tabs, Bank Hub linking, and offline encryption backups.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenTour}
              className="shrink-0 text-xs gap-1.5"
            >
              <Compass className="h-3.5 w-3.5 text-accent" />
              <span>Open Tour</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Feedback, Bug Reports, Developer Notice & Updates */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-accent" />
              <CardTitle className="text-base font-semibold">Feedback, Bug Reports &amp; Contact</CardTitle>
            </div>
            <Badge variant="accent">v{CURRENT_APP_VERSION}</Badge>
          </div>
          <CardDescription className="text-xs">
            Spotted an issue or want a new feature? Reach out directly or check GitHub for developer notices &amp; updates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface-subtle cursor-pointer select-none">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-text-primary">
                Background Update &amp; Notice Checks (GitHub)
              </div>
              <p className="text-[11px] text-text-secondary">
                On by default — only checks GitHub for app updates &amp; developer notices (zero telemetry or data sent).
              </p>
            </div>
            <SquashSwitch
              checked={bgGithubSync}
              label="Background update and notice checks"
              onChange={(next) => {
                setBackgroundGithubSyncEnabled(next);
                onSetBgGithubSync(next);
              }}
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://github.com/Krrish1411/AegisVault/issues/new"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>Report Bug / Feature Request (GitHub)</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <a
              href="https://www.instagram.com/krrish_1411/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-surface-subtle text-ink text-xs font-semibold hover:border-accent/50 transition-colors"
            >
              <span>Instagram (@krrish_1411)</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <Button
              size="sm"
              variant="outline"
              onClick={onOpenDeveloperNotice}
              className="text-xs gap-1.5"
            >
              <Bell className="h-3.5 w-3.5 text-accent" />
              <span>Developer Notice</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              isLoading={isCheckingUpdates}
              onClick={onCheckUpdates}
              className="text-xs gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5 text-accent" />
              <span>Check Updates</span>
            </Button>
          </div>
          <p className="text-[11px] text-text-muted">
            Zero background tracking: AegisVault never sends telemetry or logs. Notices (6h) and release checks (1h) fetch only static public GitHub metadata.
          </p>
        </CardContent>
      </Card>

      {/* Bin */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Bin</CardTitle>
          <CardDescription className="text-xs">
            Deleted items wait here for 30 days, so you can bring them back.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button size="sm" variant="outline" onClick={onOpenTrash} className="min-h-[44px] sm:min-h-9">
            Open the bin
          </Button>
        </CardContent>
      </Card>

      {/* Danger Zone: Data & Vault Management */}
      <Card className="border-danger/30 bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-danger">Danger Zone: Data & Vault Management</CardTitle>
            <Badge variant="danger">Irreversible Actions</Badge>
          </div>
          <CardDescription className="text-xs">
            Purge all inserted records to reset your vault, or permanently destroy the entire encrypted local database.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                  <Trash2 className="h-4 w-4 text-warning" />
                  <span>Clear All Vault Records</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Deletes all credentials, cards, bank accounts, and notes while preserving your master password and vault configuration.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenClearData}
                className="w-full text-xs text-warning border-warning/30 hover:bg-warning/10"
              >
                Clear All Data
              </Button>
            </div>

            <div className="p-4 rounded-lg border border-danger/30 bg-danger/5 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-danger">
                  <AlertTriangle className="h-4 w-4 text-danger" />
                  <span>Delete Entire Vault Database</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {isTauriDesktop
                    ? 'Permanently wipes the entire encrypted local SQLite vault database, all keys, and settings from this device.'
                    : isAndroidNative
                      ? 'Permanently wipes the entire encrypted Android SQLite vault database, Keystore keys, and settings from this device.'
                      : 'Permanently wipes the entire encrypted IndexedDB database, all keys, and settings from this browser.'}
                </p>
              </div>
              <Button
                size="sm"
                variant="danger"
                onClick={onOpenPurgeVault}
                className="w-full text-xs"
              >
                Delete Entire Vault
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* App Guide & Feature Tour Navigation Card */}
      <Card className="border-border bg-surface hover:border-accent/40 transition-colors shadow-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-accent" />
              <CardTitle className="text-base font-semibold">App Guide & Feature Tour</CardTitle>
            </div>
            <Badge variant="accent">Interactive</Badge>
          </div>
          <CardDescription className="text-xs">
            Explore the visual feature tour, verified zero-cloud architecture, cryptographic engine specifications, and comparison matrix.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-line bg-surface-subtle">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-text-primary flex items-center gap-2">
                <span>AegisVault Onboarding & Security Walkthrough</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Review how AegisVault safeguards credentials, bank accounts, UPI PINs, identities, and documents entirely on your device with zero cloud servers.
              </p>
            </div>
            <Button
              size="sm"
              variant="default"
              onClick={onNavigateWelcome}
              className="gap-2 shrink-0 text-xs font-semibold shadow-xs cursor-pointer"
            >
              <span>Open Welcome Tour</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* About AegisVault & Creator */}
      <Card className="border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-accent" />
              <CardTitle className="text-base font-semibold">About AegisVault</CardTitle>
            </div>
            <Badge variant="accent">v{CURRENT_APP_VERSION}</Badge>
          </div>
          <CardDescription className="text-xs">
            A password vault that stays on your device, encrypted with Argon2id and XChaCha20-Poly1305.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-line bg-surface-subtle">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-text-primary">
                AegisVault Digital Locker
              </div>
              <p className="text-xs text-text-secondary">
                Designed and built from the ground up for total data sovereignty. No cloud dependencies, no trackers, zero network transmission.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-accent/30 bg-accent/10 shadow-xs">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span className="text-xs text-text-secondary font-medium">Crafted by</span>
                <span className="text-xs font-black tracking-wide text-accent">
                  Krish Patel
                </span>
              </div>
              <BuyMeACoffeeButton size="sm" />
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
