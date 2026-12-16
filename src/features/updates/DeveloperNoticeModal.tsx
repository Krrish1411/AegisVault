import { Bell, Download, ExternalLink, MessageSquarePlus } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import type {
  DeveloperNoticePayload,
  ReleaseUpdateInfo,
} from '@/lib/updates/githubNoticeService';

export interface DeveloperNoticeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'notice' | 'update';
  notice?: DeveloperNoticePayload | undefined;
  updateInfo?: ReleaseUpdateInfo | null;
  onAcknowledge: () => void;
}

const GITHUB_ISSUES_URL = 'https://github.com/Krrish1411/AegisVault/issues';
const INSTAGRAM_URL = 'https://instagram.com/krrish_1411';
const RELEASES_URL = 'https://github.com/Krrish1411/AegisVault/releases/latest';

export function DeveloperNoticeModal({
  open,
  onOpenChange,
  mode,
  notice,
  updateInfo,
  onAcknowledge,
}: DeveloperNoticeModalProps) {
  const isUpdate = mode === 'update' && Boolean(updateInfo);
  const title = isUpdate
    ? updateInfo!.title
    : notice?.title ?? 'Hey! Actually Using AegisVault?';
  const highlight = isUpdate
    ? updateInfo!.highlight
    : notice?.highlight ?? '';
  const bullets = isUpdate
    ? updateInfo!.bullets
    : notice?.bullets ?? [];
  const releaseHref = isUpdate ? updateInfo!.releaseUrl : RELEASES_URL;

  const handleClose = () => {
    onAcknowledge();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onAcknowledge();
        onOpenChange(next);
      }}
      title={title}
      size="lg"
    >
      <div className="space-y-4 pt-1">
        {/* Highlight Callout Box */}
        <div
          className={`rounded-xl border p-4 space-y-2 ${
            isUpdate
              ? 'border-accent/40 bg-accent/10'
              : 'border-rose-500/35 bg-rose-500/10'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider ${
              isUpdate ? 'text-accent' : 'text-rose-400'
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span>{isUpdate ? `Update Available · v${updateInfo!.version}` : 'Notice'}</span>
          </div>
          <p className="text-sm font-semibold text-ink leading-relaxed">
            {highlight}
          </p>
        </div>

        {/* Multi-bullet details box */}
        {bullets.length > 0 && (
          <div className="rounded-xl border border-border bg-background/80 p-4 space-y-2.5">
            <ul className="space-y-2">
              {bullets.map((line, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-[13px] text-text-secondary leading-relaxed"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 rounded-full bg-accent shrink-0"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          <div className="flex flex-wrap items-center gap-2">
            {isUpdate && (
              <a
                href={releaseHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-accent hover:bg-accent-hover text-accent-foreground text-[13px] font-bold transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>Download Update</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl text-[13px] font-semibold transition-colors ${
                isUpdate
                  ? 'border border-border bg-background hover:border-accent/40 text-ink'
                  : 'bg-accent hover:bg-accent-hover text-accent-foreground font-bold'
              }`}
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>GitHub Issues</span>
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-border bg-background hover:border-accent/40 text-[13px] font-semibold text-ink transition-colors"
            >
              <ExternalLink className="h-4 w-4 text-accent" />
              <span>Instagram (@krrish_1411)</span>
            </a>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClose}
            className="min-h-[40px] px-4 text-[13px] font-semibold"
          >
            Got it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
