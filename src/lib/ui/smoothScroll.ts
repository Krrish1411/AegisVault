export function smoothScrollToElement(id: string, durationMs = 520, offsetPx = 72): void {
  const target = document.getElementById(id);
  if (!target) return;

  const startY = window.scrollY || document.documentElement.scrollTop || 0;
  const targetY =
    id === 'top'
      ? 0
      : Math.max(0, target.getBoundingClientRect().top + startY - offsetPx);
  const distance = targetY - startY;

  if (Math.abs(distance) < 2) return;

  let startTime: number | null = null;
  const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

  const step = (timestamp: number) => {
    if (startTime === null) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    window.scrollTo(0, startY + distance * easeOutCubic(progress));
    if (progress < 1) {
      window.requestAnimationFrame(step);
    }
  };

  window.requestAnimationFrame(step);
}
