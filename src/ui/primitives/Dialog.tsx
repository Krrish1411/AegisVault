import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { acquireScrollLock } from '@/lib/ui/scrollLock';
import { useFocusTrap } from '@/lib/ui/useFocusTrap';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';

const maxWidthClasses: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md sm:max-w-lg',
  lg: 'max-w-lg sm:max-w-xl lg:max-w-2xl',
  xl: 'max-w-xl sm:max-w-2xl lg:max-w-3xl',
  '2xl': 'max-w-2xl sm:max-w-3xl lg:max-w-4xl',
  '3xl': 'max-w-3xl sm:max-w-4xl lg:max-w-5xl',
  '4xl': 'max-w-4xl sm:max-w-5xl lg:max-w-6xl',
};

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  size?: DialogSize;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  size = 'xl',
}: DialogProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);

  // Accessible focus trap
  useFocusTrap(dialogRef, open);

  // Reference-counted scroll lock & Escape key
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
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center w-full max-w-full overflow-hidden px-3 sm:px-6"
      style={{
        paddingTop: 'max(0.75rem, var(--safe-top, env(safe-area-inset-top, 0px)))',
        paddingBottom: 'max(0.75rem, var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
      }}
    >
      {/* Backdrop with unconditional dismiss */}
      <div
        className="fixed inset-0 bg-slate-950/55 dark:bg-[#04070D]/75 backdrop-blur-md anim-backdrop"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Dialog content with Desktop Widening, perfectly centered on viewport */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'dialog-title' : undefined}
        aria-describedby={description ? 'dialog-description' : undefined}
        tabIndex={-1}
        className={cn(
          'vault-panel relative z-50 w-full max-w-[calc(100vw-1.5rem)] overflow-x-hidden rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-modal text-ink transition-opacity duration-150 anim-pop max-h-[94%] sm:max-h-[90%] flex flex-col focus:outline-none',
          maxWidthClasses[size],
          className
        )}
      >
        <div className="flex items-start justify-between gap-2.5 sm:gap-4 mb-4 shrink-0 pb-3.5 border-b border-border">
          <div className="min-w-0">
            {title && (
              <h2 id="dialog-title" className="text-lg sm:text-xl font-display font-bold leading-tight text-ink break-words">
                {title}
              </h2>
            )}
            {description && (
              <p id="dialog-description" className="modal-description-subtitle mt-1.5 text-[13px] text-text-secondary leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] -mr-1 sm:mr-0 flex items-center justify-center rounded-xl text-text-secondary hover:text-ink hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer active:scale-95 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className="overflow-y-auto overflow-x-hidden overscroll-contain min-h-0 flex-1 pr-1 custom-scrollbar"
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
    </div>,
    document.body
  );
}
