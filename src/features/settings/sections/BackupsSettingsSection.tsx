import {
  Download,
  Upload,
  FileArchive,
  FileSpreadsheet,
  ExternalLink,
} from 'lucide-react';
import {
  getLastAutoBackupMeta,
  setAutoBackupEnabled,
  setAutoBackupMaxDays,
} from '@/application/services/autoBackupQueue';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
import { Button } from '@/ui/primitives/Button';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import type { ToastItem } from '@/state/uiStore';

interface BackupsSettingsSectionProps {
  isTauriDesktop: boolean;
  isAndroidNative: boolean;
  isWebBrowser: boolean;
  autoBackupOn: boolean;
  autoBackupDays: number;
  lastBackupMeta: ReturnType<typeof getLastAutoBackupMeta>;
  isBackingUpNow: boolean;
  onOpenExport: () => void;
  onOpenImport: () => void;
  onOpenExternalImport: () => void;
  onOpenCsvExport: () => void;
  onSetAutoBackupOn: (next: boolean) => void;
  onSetAutoBackupDays: (count: number) => void;
  onBackupNow: () => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
}

export function BackupsSettingsSection({
  isTauriDesktop,
  isAndroidNative,
  isWebBrowser,
  autoBackupOn,
  autoBackupDays,
  lastBackupMeta,
  isBackingUpNow,
  onOpenExport,
  onOpenImport,
  onOpenExternalImport,
  onOpenCsvExport,
  onSetAutoBackupOn,
  onSetAutoBackupDays,
  onBackupNow,
  addToast,
}: BackupsSettingsSectionProps) {
  return (
    <Card className="vault-panel border-border bg-surface">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Encrypted Portability & Backups</CardTitle>
        <CardDescription className="text-xs">
          Export or restore full encrypted snapshots (.aegisvault), or import accounts from other password managers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Export Card */}
          <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-accent" />
                <span className="text-xs font-semibold text-text-primary">Export Encrypted Backup</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Downloads an encrypted `.aegisvault` container containing your complete vault payload.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenExport}
              className="w-full text-xs gap-1.5"
            >
              <FileArchive className="h-3.5 w-3.5" />
              <span>Create Backup</span>
            </Button>
          </div>

          {/* Import Backup Card */}
          <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3 flex flex-col justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-accent" />
                <span className="text-xs font-semibold text-text-primary">Restore from Backup</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Restore or merge items from a previous encrypted `.aegisvault` file.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenImport}
              className="w-full text-xs gap-1.5"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Backup</span>
            </Button>
          </div>

          {/* Third-Party Migration / CSV Card */}
          <div className="p-4 rounded-lg border border-accent/40 bg-accent/5 space-y-3 flex flex-col justify-between shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-accent" />
                <span className="text-xs font-bold text-text-primary">Import CSV & Password Managers</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Import from CSV, Bitwarden, 1Password, Proton Pass, Chromium-based browsers, LastPass, or KeePass.
              </p>
            </div>
            <Button
              size="sm"
              variant="default"
              onClick={onOpenExternalImport}
              className="w-full text-xs gap-1.5 font-semibold"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Passwords / CSV</span>
            </Button>
          </div>

          {/* Unencrypted CSV Export Card */}
          <div className="p-4 rounded-lg border border-warning/35 bg-warning/5 space-y-3 flex flex-col justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-warning" />
                <span className="text-xs font-semibold text-text-primary">Export Unencrypted CSV</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Spreadsheet-ready UTF-8 CSV (requires Master Password confirmation &amp; security warning).
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenCsvExport}
              className="w-full text-xs gap-1.5 border-warning/40 text-warning hover:bg-warning/10"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV…</span>
            </Button>
          </div>
        </div>

        {/* Auto Encrypted Rolling Backup on Lock */}
        <div className="p-4 rounded-lg border border-border bg-surface-subtle space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-text-primary">
                Auto Encrypted Backup on Lock / Close
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Saves an encrypted <code>.aegisvault</code> snapshot (opens with your exact Master Password &amp; 24-word Recovery Phrase) whenever you lock.
              </p>
            </div>
            {(isTauriDesktop || isAndroidNative) && (
              <SquashSwitch
                checked={autoBackupOn}
                label="Enable 7-day rolling encrypted auto-backup"
                onChange={(next) => {
                  onSetAutoBackupOn(next);
                  setAutoBackupEnabled(next);
                  addToast({
                    title: next ? 'Auto-Backup Enabled' : 'Auto-Backup Paused',
                    description: next
                      ? `Daily encrypted backups will be saved (${autoBackupDays}-day retention).`
                      : 'Automatic backup on lock has been turned off.',
                    variant: 'default',
                  });
                }}
              />
            )}
          </div>

          {(isTauriDesktop || isAndroidNative) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
              <div className="space-y-0.5">
                <span className="text-text-secondary">
                  Last Auto-Backup:{' '}
                  <span className="font-mono text-text-primary">
                    {lastBackupMeta.lastAt
                      ? new Date(lastBackupMeta.lastAt).toLocaleString()
                      : 'Not backed up yet today'}
                  </span>
                </span>
                {lastBackupMeta.lastError && (
                  <p className="text-[11px] text-amber-500">
                    Last error: {lastBackupMeta.lastError}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                isLoading={isBackingUpNow}
                onClick={onBackupNow}
                className="text-xs gap-1.5"
              >
                <span>Backup Now</span>
              </Button>
            </div>
          )}

          {isWebBrowser ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-ink/85 leading-relaxed">
              <strong className="text-amber-500">Browser Storage Notice:</strong> On the web, your encrypted vault is stored inside this browser&apos;s local IndexedDB. Clearing browser cache/site data or uninstalling this browser will permanently delete your local vault. Browser security prevents silent background file writes — please download an encrypted <code className="font-mono">.aegisvault</code> backup regularly.
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                <span>Keep latest (days):</span>
                {([3, 7, 14] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      onSetAutoBackupDays(count);
                      setAutoBackupMaxDays(count);
                      addToast({
                        title: 'Backup Retention Updated',
                        description: `Keeping latest ${count} daily auto-backups (default 7).`,
                        variant: 'default',
                      });
                    }}
                    className={`px-2 py-1 rounded-md border text-xs font-mono cursor-pointer ${
                      autoBackupDays === count
                        ? 'border-accent bg-accent/15 text-accent font-semibold'
                        : 'border-border bg-surface hover:border-accent/50'
                    }`}
                  >
                    {count}
                  </button>
                ))}
                <span className="text-[11px] font-mono text-ink/55">
                  {isTauriDesktop ? 'Documents/AegisVault/Auto-Backups/' : 'Downloads/AegisVault/'}
                </span>
              </div>

              {isTauriDesktop && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      const { openBackupFolder } = await import('@/lib/platform/nativeFileSaver');
                      await openBackupFolder();
                    } catch (err) {
                      addToast({
                        title: 'Could Not Open Folder',
                        description:
                          err instanceof Error
                            ? err.message
                            : 'Unable to open Documents/AegisVault/Auto-Backups/.',
                        variant: 'danger',
                      });
                    }
                  }}
                  className="text-xs gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Backup Folder</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
