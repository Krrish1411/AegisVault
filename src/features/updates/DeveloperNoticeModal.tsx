import { Bell, MessageSquare, ExternalLink } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import type { DeveloperNoticePayload } from '@/lib/updates/githubNoticeService';

export interface DeveloperNoticeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice: DeveloperNoticePayload;
  onAcknowledge: () => void;
}

const GITHUB_ISSUES_URL = 'https://github.com/Krrish1411/AegisVault/issues';
const INSTAGRAM_URL = 'https://www.instagram.com/krrish_1411/';

export function DeveloperNoticeModal({
  open,
  onOpenChange,
  notice,
  onAcknowledge,
}: DeveloperNoticeModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onAcknowledge();
        onOpenChange(nextOpen);
      }}
      title={notice.title}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-accent/25 bg-accent/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-bold text-accent">
            <Bell className="h-4 w-4 shrink-0" />
            <span>Developer Notice</span>
          </div>
          <p className="text-sm font-medium text-ink leading-relaxed">{notice.highlight}</p>
        </div>

        <ul className="rounded-xl border border-border bg-surface-subtle p-4 space-y-2.5 text-sm text-text-secondary">
          {notice.bullets.map((line, i) => (
            <li key={i} className="flex items-start gap-2.5 leading-relaxed">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-accent text-accent-foreground text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>GitHub Issues</span>
            </a>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-border bg-surface hover:border-accent/40 text-xs font-semibold text-ink transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-accent" />
              <span>Instagram (@krrish_1411)</span>
            </a>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onAcknowledge();
              onOpenChange(false);
            }}
            className="min-h-[40px] px-4 font-semibold"
          >
            Got it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
