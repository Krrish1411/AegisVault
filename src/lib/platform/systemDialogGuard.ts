let activeDialogCount = 0;
let safetyTimer: ReturnType<typeof setTimeout> | null = null;
let globalInstalled = false;

function clearSafetyTimer() {
  if (safetyTimer) {
    clearTimeout(safetyTimer);
    safetyTimer = null;
  }
}

export function beginSystemDialog(timeoutMs = 120_000): void {
  activeDialogCount += 1;
  clearSafetyTimer();
  // Safety net: never leave auto-lock permanently paused if OS swallows focus/cancel
  safetyTimer = setTimeout(() => {
    activeDialogCount = 0;
    safetyTimer = null;
  }, timeoutMs);

  if (typeof window !== 'undefined') {
    const onWindowFocus = () => {
      // Wait 600ms after focus returns so <input type="file"> onChange runs while unlocked
      setTimeout(() => {
        endSystemDialog();
      }, 600);
      window.removeEventListener('focus', onWindowFocus);
    };
    window.addEventListener('focus', onWindowFocus, { once: true });
  }
}

export function endSystemDialog(): void {
  activeDialogCount = Math.max(0, activeDialogCount - 1);
  if (activeDialogCount === 0) {
    clearSafetyTimer();
  }
}

export function isSystemDialogActive(): boolean {
  return activeDialogCount > 0;
}

/**
 * Installs ONE global capture-phase listener so EVERY <input type="file">
 * across the entire app (and any future screen) automatically pauses
 * blur/visibility auto-lock on Linux, Windows, macOS, Android & Web.
 */
export function installGlobalFilePickerGuard(): () => void {
  if (typeof document === 'undefined' || globalInstalled) return () => {};
  globalInstalled = true;

  const onClickCapture = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target instanceof HTMLInputElement && target.type === 'file') {
      beginSystemDialog();
      return;
    }
    const label = target.closest('label');
    if (label) {
      const control = label.control;
      if (control instanceof HTMLInputElement && control.type === 'file') {
        beginSystemDialog();
      }
    }
  };

  const onChangeCapture = (event: Event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === 'file') {
      setTimeout(() => endSystemDialog(), 500);
    }
  };

  document.addEventListener('click', onClickCapture, true);
  document.addEventListener('change', onChangeCapture, true);

  return () => {
    document.removeEventListener('click', onClickCapture, true);
    document.removeEventListener('change', onChangeCapture, true);
    globalInstalled = false;
  };
}

export function guardedConfirm(message: string): boolean {
  beginSystemDialog(30_000);
  try {
    return window.confirm(message);
  } finally {
    setTimeout(() => endSystemDialog(), 300);
  }
}
