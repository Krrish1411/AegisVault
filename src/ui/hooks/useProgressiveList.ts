import * as React from 'react';

export interface UseProgressiveListResult<T> {
  readonly visibleItems: readonly T[];
  readonly hasMore: boolean;
  readonly sentinelRef: React.RefObject<HTMLDivElement | null>;
  readonly loadMore: () => void;
}

/**
 * Windows large lists into 60-item batches using IntersectionObserver
 * so 1,000-2,000+ vault entries render in <16ms on first paint.
 */
export function useProgressiveList<T>(
  items: readonly T[],
  initialCount = 60,
  batchSize = 60
): UseProgressiveListResult<T> {
  const [visibleCount, setVisibleCount] = React.useState(initialCount);
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setVisibleCount(initialCount);
  }, [items, initialCount]);

  const loadMore = React.useCallback(() => {
    setVisibleCount((prev) => Math.min(items.length, prev + batchSize));
  }, [items.length, batchSize]);

  const hasMore = visibleCount < items.length;

  React.useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === 'undefined') return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const visibleItems = React.useMemo(
    () => (items.length <= visibleCount ? items : items.slice(0, visibleCount)),
    [items, visibleCount]
  );

  return { visibleItems, hasMore, sentinelRef, loadMore };
}
