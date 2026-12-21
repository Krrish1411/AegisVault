import * as React from 'react';
import { ArrowUpCircle, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import {
  buildDirectAssetUrl,
  buildLinuxUpdateCommand,
  CURRENT_APP_VERSION,
  detectHostPlatform,
  type DetectedHostPlatform,
  type LinuxDistroFamily,
  type ReleaseUpdateInfo,
} from '@/lib/updates/githubNoticeService';

export interface UpdateAvailableModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  updateInfo: ReleaseUpdateInfo;
  onDismiss: () => void;
}

const DISTRO_TABS: Array<{ id: LinuxDistroFamily; label: string }> = [
  { id: 'arch', label: 'Arch / CachyOS' },
  { id: 'debian', label: 'Debian / Ubuntu' },
  { id: 'fedora', label: 'Fedora / SUSE' },
  { id: 'appimage', label: 'AppImage' },
];

export function UpdateAvailableModal({
  open,
  onOpenChange,
  updateInfo,
  onDismiss,
}: UpdateAvailableModalProps) {
  const [platform, setPlatform] = React.useState<DetectedHostPlatform>('web');
  const [distro, setDistro] = React.useState<LinuxDistroFamily>('arch');
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    void detectHostPlatform().then((detected) => {
      if (!active) return;
      setPlatform(detected);
      if (detected === 'linux-arch') setDistro('arch');
      else if (detected === 'linux-debian') setDistro('debian');
      else if (detected === 'linux-fedora') setDistro('fedora');
      else if (detected === 'linux-appimage') setDistro('appimage');
    });
    return () => {
      active = false;
    };
  }, [open]);

  const isLinux = platform.startsWith('linux-');
  const command = buildLinuxUpdateCommand(updateInfo.version, distro);
  const directUrl = buildDirectAssetUrl(updateInfo.version, platform);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const primaryLabel =
    platform === 'android'
      ? 'Download Android APK'
      : platform === 'windows'
        ? 'Download Windows Installer'
        : platform === 'macos'
          ? 'Download macOS DMG'
          : 'View GitHub Release';

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={updateInfo.title}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <ArrowUpCircle className="h-4 w-4 shrink-0" />
          <span className="font-mono font-semibold tabular-nums">
            v{CURRENT_APP_VERSION} → v{updateInfo.version}
          </span>
        </div>

        <p className="text-sm text-text-secondary leading-relaxed">{updateInfo.highlight}</p>

        {updateInfo.bullets.length > 0 && (
          <ul className="space-y-1.5 rounded-xl border border-border bg-surface-subtle p-3.5 text-xs text-text-secondary">
            {updateInfo.bullets.slice(0, 3).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        {isLinux && (
          <div className="space-y-2.5 rounded-xl border border-border bg-surface-subtle p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {DISTRO_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDistro(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    distro === tab.id
                      ? 'bg-accent text-accent-foreground'
                      : 'border border-border bg-surface text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {distro === 'appimage' ? (
              <a
                href={command}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download AppImage</span>
              </a>
            ) : (
              <div className="space-y-2">
                <div className="overflow-x-auto rounded-lg border border-border bg-background p-2.5 font-mono text-[11px] text-ink select-all">
                  {command}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-text-secondary">
                    Upgrades in place — your encrypted vault &amp; backups stay untouched.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleCopy()}
                    className="gap-1.5 shrink-0 active:scale-[0.97] transition-transform duration-100"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Command'}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <div className="flex flex-wrap items-center gap-2">
            {!isLinux && (
              <a
                href={directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{primaryLabel}</span>
              </a>
            )}
            <a
              href={updateInfo.releaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-text-primary hover:border-accent/50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Release Notes</span>
            </a>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onDismiss();
              onOpenChange(false);
            }}
          >
            Later
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
