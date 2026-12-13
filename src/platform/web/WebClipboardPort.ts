import type { ClipboardPort, ClipboardWriteOptions } from '../ports/ClipboardPort';
import { logger } from '@/lib/logger';

export class WebClipboardPort implements ClipboardPort {
  private clearTimer: ReturnType<typeof setTimeout> | null = null;
  private lastWrittenValue: string | null = null;

  async writeText(text: string, options?: ClipboardWriteOptions): Promise<void> {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    this.lastWrittenValue = text;
    logger.debug('Copied text to clipboard (sensitive content protected)', { component: 'WebClipboardPort' });

    const timeoutMs = options?.autoClearMs !== undefined ? options.autoClearMs : 20000;
    if (timeoutMs > 0) {
      this.clearTimer = setTimeout(async () => {
        try {
          await this.clear();
          logger.debug('Clipboard auto-cleared after timeout', { component: 'WebClipboardPort' });
        } catch {
          // Ignored if permissions or focus changed
        } finally {
          this.clearTimer = null;
        }
      }, timeoutMs);
    }
  }

  async readText(): Promise<string> {
    if (navigator.clipboard?.readText) {
      return await navigator.clipboard.readText();
    }
    return '';
  }

  async clear(): Promise<void> {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }

    if (this.lastWrittenValue === null) {
      return;
    }

    const expected = this.lastWrittenValue;
    this.lastWrittenValue = null;

    if (navigator.clipboard?.readText) {
      try {
        const current = await navigator.clipboard.readText();
        if (current !== expected) {
          return;
        }
      } catch {
        // readText permission may not be granted; proceed with clearing best-effort
      }
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText('');
    }
  }

  hasActiveClearTimer(): boolean {
    return this.clearTimer !== null;
  }
}

export const webClipboard = new WebClipboardPort();
