import React from 'react';

export function useSlidingPill<T extends string>(activeKey: T) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const itemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = React.useState<{ x: number; width: number; ready: boolean }>({
    x: 0,
    width: 0,
    ready: false,
  });

  const measure = React.useCallback(() => {
    const container = containerRef.current;
    const activeEl = itemRefs.current[activeKey];
    if (!container || !activeEl) return;
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    setPillStyle({
      x: activeRect.left - containerRect.left + container.scrollLeft,
      width: activeRect.width,
      ready: true,
    });
  }, [activeKey]);

  React.useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  const setItemRef = React.useCallback(
    (key: T) => (el: HTMLButtonElement | null) => {
      itemRefs.current[key] = el;
    },
    []
  );

  return { containerRef, setItemRef, pillStyle };
}
