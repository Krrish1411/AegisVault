import * as React from 'react';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { acquireScrollLock } from '@/lib/ui/scrollLock';
import { useFocusTrap } from '@/lib/ui/useFocusTrap';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  position?: 'right' | 'bottom';
  className?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  position = 'right',
  className,
}: SheetProps) {
  const sheetRef = React.useRef<HTMLDivElement>(null);

  useFocusTrap(sheetRef, open);

  React.useEffect(() => {
    if (!open) return;

    const releaseScrollLock = acquireScrollLock();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      releaseScrollLock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 dark:bg-[#04070D]/80 backdrop-blur-md transition-opacity"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Sheet panel */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'sheet-title' : undefined}
        aria-describedby={description ? 'sheet-description' : undefined}
        tabIndex={-1}
        className={cn(
          'vault-panel fixed z-50 flex flex-col bg-surface px-4 sm:px-6 shadow-modal transition-all border-border text-ink focus:outline-none',
          position === 'right' && 'inset-y-0 right-0 h-full w-full max-w-md border-l animate-fade-in',
          position === 'bottom' && 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl border-t animate-slide-up',
          className
        )}
        style={{
          paddingTop: position === 'right' ? 'max(1.25rem, var(--safe-top, 0px))' : '1.25rem',
          paddingBottom: 'max(1.25rem, var(--safe-bottom, 0px))',
        }}
      >
        <div className="flex items-start justify-between gap-4 mb-4 pb-3.5 border-b border-border">
          <div className="min-w-0">
            {title && (
              <h2 id="sheet-title" className="text-lg font-display font-bold leading-tight text-ink">
                {title}
              </h2>
            )}
            {description && (
              <p id="sheet-description" className="mt-1 text-[13px] text-text-secondary leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close sheet"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-text-secondary hover:text-ink hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer active:scale-95 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="overflow-y-auto overscroll-contain min-h-0 flex-1 custom-scrollbar pr-1"
          onFocus={(e) => {
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
              setTimeout(() => target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
            }
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
