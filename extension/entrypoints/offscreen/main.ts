import { sha256Hex } from '../../lib/clipboardHash';

/**
 * Chrome's worker has no clipboard, so this hidden page clears it.
 * It clears only when the clipboard still holds the value AegisVault copied.
 */
browser.runtime.onMessage.addListener(
  (msg: { type?: string; hash?: string }, _sender: unknown, sendResponse: (r: unknown) => void) => {
    if (msg.type !== 'OFFSCREEN_CLEAR_CLIPBOARD') return undefined;
    void (async () => {
      const box = document.getElementById('clip') as HTMLTextAreaElement;
      box.value = '';
      box.focus();
      document.execCommand('paste');
      if (box.value && (await sha256Hex(box.value)) !== msg.hash) {
        sendResponse({ ok: true, cleared: false });
        return;
      }
      // execCommand can't copy an empty selection, so one space replaces the secret
      box.value = ' ';
      box.select();
      const cleared = document.execCommand('copy');
      box.value = '';
      sendResponse({ ok: cleared, cleared });
    })();
    return true;
  }
);
