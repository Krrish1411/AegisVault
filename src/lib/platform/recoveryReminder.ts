/** Remembers only that the recovery words were never checked. Never store the words themselves. */
const RECOVERY_UNCHECKED_KEY = 'aegisvault_recovery_words_unchecked';

export function isRecoveryCheckPending(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(RECOVERY_UNCHECKED_KEY) === 'true';
}

export function setRecoveryCheckPending(pending: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (pending) localStorage.setItem(RECOVERY_UNCHECKED_KEY, 'true');
    else localStorage.removeItem(RECOVERY_UNCHECKED_KEY);
  } catch {
    // Storage can be full or blocked. The reminder is a convenience, so carry on.
  }
}
