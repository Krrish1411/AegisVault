let dialogActive = false;
let safetyTimer: ReturnType<typeof setTimeout> | null = null;
let returnGraceTimer: ReturnType<typeof setTimeout> | null = null;
let cleanupReturnListeners: (() => void) | null = null;
let globalInstalled = false;

function clearTimers(): void {
  if (safetyTimer) {
    clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  if (returnGraceTimer) {
    clearTimeout(returnGraceTimer);
    returnGraceTimer = null;
  }
}

function resetSystemDialog(): void {
  dialogActive = false;
  clearTimers();
  if (cleanupReturnListeners) {
    cleanupReturnListeners();
    cleanupReturnListeners = null;
  }
}

export function beginSystemDialog(timeoutMs = 30_000): void {
  const effectiveTimeout = Math.min(Math.max(timeoutMs, 5_000), 45_000);
  dialogActive = true;
  clearTimers();
  if (cleanupReturnListeners) {
    cleanupReturnListeners();
    cleanupReturnListeners = null;
  }

  // Safety net: never leave auto-lock paused longer than the bounded timeout
  safetyTimer = setTimeout(() => {
    resetSystemDialog();
  }, effectiveTimeout);

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const onReturn = () => {
      if (cleanupReturnListeners) {
        cleanupReturnListeners();
        cleanupReturnListeners = null;
      }
      if (returnGraceTimer) clearTimeout(returnGraceTimer);
      // 800ms grace so <input type="file"> onChange runs while unlocked, then re-arm auto-lock
      returnGraceTimer = setTimeout(() => {
        resetSystemDialog();
      }, 800);
    };

    const onVisibilityReturn = () => {
      if (document.visibilityState === 'visible') {
        onReturn();
      }
    };

    window.addEventListener('focus', onReturn, { once: true });
    document.addEventListener('visibilitychange', onVisibilityReturn);
    cleanupReturnListeners = () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onVisibilityReturn);
    };
  }
}

export function endSystemDialog(): void {
  resetSystemDialog();
}

export function isSystemDialogActive(): boolean {
  return dialogActive;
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
