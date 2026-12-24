import * as React from 'react';
import { cn } from '@/lib/utils';

export type AssembleDirection = 'up' | 'down' | 'left' | 'right' | 'scale';

export interface RevealBlockProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  delayMs?: number;
  direction?: AssembleDirection;
}

const HIDDEN_TRANSFORM: Record<AssembleDirection, string> = {
  up: 'opacity-0 translate-y-4',
  down: 'opacity-0 -translate-y-4',
  left: 'opacity-0 -translate-x-5',
  right: 'opacity-0 translate-x-5',
  scale: 'opacity-0 scale-95',
};

/**
 * Calm institutional scroll-reveal block.
 * Triggers once via IntersectionObserver, uses GPU-only transforms (zero blur),
 * and honors prefers-reduced-motion.
 */
export function RevealBlock({
  children,
  className,
  delayMs = 0,
  direction = 'up',
  style,
  ...props
}: RevealBlockProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = React.useState(() => {
    if (typeof window === 'undefined') return true;
    if (typeof IntersectionObserver === 'undefined') return true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    return false;
  });

  React.useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={cn(
        'min-w-0 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none motion-reduce:transform-none',
        visible ? 'opacity-100 translate-x-0 translate-y-0 scale-100' : HIDDEN_TRANSFORM[direction],
        className
      )}
      style={{
        ...(delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : {}),
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export const AssembleBlock = RevealBlock;

export interface TypewriterHeadlineProps {
  text: string;
  accentText?: string;
  className?: string;
  speedMs?: number;
}

export function TypewriterHeadline({
  text,
  accentText = '',
  className,
  speedMs = 28,
}: TypewriterHeadlineProps) {
  const full = accentText ? `${text} ${accentText}` : text;
  const reduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [count, setCount] = React.useState(() => {
    if (typeof window === 'undefined') return full.length;
    if (reduced) return full.length;
    return 0;
  });

  React.useEffect(() => {
    if (count >= full.length) return;
    const timer = setTimeout(() => setCount((c) => Math.min(full.length, c + 1)), speedMs);
    return () => clearTimeout(timer);
  }, [count, full.length, speedMs]);

  const typedMain = text.slice(0, Math.min(count, text.length));
  const accentOffset = text.length + 1;
  const typedAccent =
    accentText && count > accentOffset ? accentText.slice(0, count - accentOffset) : '';

  return (
    <h1 className={cn('relative', className)} aria-label={full}>
      {/* Reserves exact multi-line height from frame 0 — zero layout shift on scroll */}
      <span className="invisible pointer-events-none select-none block" aria-hidden="true">
        {text}
        {accentText ? <> {accentText}</> : null}
      </span>
      <span className="absolute inset-0 block" aria-hidden="true">
        <span>{typedMain}</span>
        {typedAccent && (
          <>
            {' '}
            <span className="text-accent">{typedAccent}</span>
          </>
        )}
        {!reduced && count < full.length && (
          <span className="inline-block w-[3px] h-[0.88em] align-middle ml-1 rounded-full bg-accent animate-pulse" />
        )}
      </span>
    </h1>
  );
}

/**
 * GPU-composited 2px top reading progress bar for long-form screens.
 */
export function ScrollProgressBar() {
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = doc.scrollHeight - doc.clientHeight;
      if (maxScroll <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none"
    >
      <div
        className="h-full w-full origin-left bg-gradient-to-r from-accent via-sky-400 to-accent transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${progress / 100})` }}
      />
    </div>
  );
}
