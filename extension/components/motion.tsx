import * as React from 'react';
import { Copy, Check, Trash2 } from 'lucide-react';

/**
 * Measures the active pill/tab inside a container and returns a GPU-accelerated
 * transform + size style for the shared sliding thumb element.
 */
export function useSlidingPill(activeKey: string, triggerKey?: string | number) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const itemsRef = React.useRef<Map<string, HTMLElement>>(new Map());
  const [thumbStyle, setThumbStyle] = React.useState<React.CSSProperties>({
    opacity: 0,
    width: 0,
    height: 0,
    transform: 'translate3d(0px, 0px, 0)',
  });

  const registerItem = React.useCallback((key: string) => {
    return (el: HTMLElement | null) => {
      if (el) {
        itemsRef.current.set(key, el);
      } else {
        itemsRef.current.delete(key);
      }
    };
  }, []);

  const measure = React.useCallback(() => {
    const el = itemsRef.current.get(activeKey);
    if (!el) {
      setThumbStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }
    setThumbStyle({
      opacity: 1,
      width: el.offsetWidth,
      height: el.offsetHeight,
      transform: `translate3d(${el.offsetLeft}px, ${el.offsetTop}px, 0)`,
    });
  }, [activeKey]);

  React.useLayoutEffect(() => {
    measure();
  }, [measure, triggerKey]);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  return { containerRef, registerItem, thumbStyle };
}

/**
 * Tactile copy button with blur-crossfade Copy -> Check swap and automatic
 * clipboard auto-clear registration for secrets.
 */
export function CopyChipButton({
  value,
  label = 'Copy',
  secret = false,
  onCopied,
  compact = false,
}: {
  value: string;
  label?: string;
  secret?: boolean;
  onCopied?: () => void;
  compact?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (secret) {
        void browser.runtime.sendMessage({ type: 'CLIPBOARD_COPIED', value });
      }
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard denied
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        className="ext-icon-btn"
        style={{ width: 26, height: 26 }}
        aria-label={copied ? 'Copied' : label}
        title={copied ? 'Copied!' : label}
        onClick={(e) => void handleCopy(e)}
      >
        <span key={copied ? 'ok' : 'cp'} className="icon-swap">
          {copied ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className="ext-btn tactile-btn"
      style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
      aria-label={copied ? 'Copied' : label}
      onClick={(e) => void handleCopy(e)}
    >
      <span key={copied ? 'ok' : 'cp'} className="icon-swap">
        {copied ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
      </span>
      <span>{copied ? 'Copied!' : label}</span>
    </button>
  );
}

/**
 * Press-and-hold 1.1s destructive button so deleting an item can never happen
 * by an accidental click.
 */
export function HoldToDeleteButton({
  onConfirm,
  label = 'Hold to Delete',
}: {
  onConfirm: () => void;
  label?: string;
}) {
  const [holding, setHolding] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);

  const cancel = React.useCallback(() => {
    setHolding(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = React.useCallback(() => {
    cancel();
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      setHolding(false);
      timerRef.current = null;
      onConfirm();
    }, 1100);
  }, [cancel, onConfirm]);

  React.useEffect(() => cancel, [cancel]);

  return (
    <button
      type="button"
      className={`hold-delete-btn tactile-btn${holding ? ' holding' : ''}`}
      aria-label={`${label} (press and hold for 1 second)`}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cancel();
        }
      }}
    >
      <span className="hold-delete-fill" aria-hidden="true" />
      <Trash2 size={13} style={{ position: 'relative', zIndex: 1 }} />
      <span style={{ position: 'relative', zIndex: 1 }}>
        {holding ? 'Keep holding…' : label}
      </span>
    </button>
  );
}
