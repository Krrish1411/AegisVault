import { Capacitor } from '@capacitor/core';
import sodium from 'libsodium-wrappers-sumo';
import type { ClipboardPort, ClipboardWriteOptions } from '../ports/ClipboardPort';
import { logger } from '@/lib/logger';

interface NativeAegisClipboardPlugin {
  writeSensitive(options: { text: string; autoClearMs?: number }): Promise<void>;
  clear(): Promise<void>;
}

export type LateClearResult = 'cleared_late' | 'not_cleared';

export class WebClipboardPort implements ClipboardPort {
  private onLateClear: ((result: LateClearResult) => void) | null = null;

  /** The browser refuses to clear while its window is in the background. This tells the person how it ended. */
  setLateClearHandler(handler: ((result: LateClearResult) => void) | null): void {
    this.onLateClear = handler;
  }

  private clearTimer: ReturnType<typeof setTimeout> | null = null;
  private lastWrittenHash: string | null = null;

  private async hashText(text: string): Promise<string> {
    const data = new TextEncoder().encode(text);
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    await sodium.ready;
    const blake = sodium.crypto_generichash(32, text, null);
    return Array.from(blake, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  private getNativeClipboardPlugin(): NativeAegisClipboardPlugin | null {
    if (!Capacitor.isNativePlatform()) return null;
    const plugins = (Capacitor as unknown as { Plugins?: Record<string, unknown> }).Plugins;
    const plugin = plugins?.['AegisClipboard'] as NativeAegisClipboardPlugin | undefined;
    return plugin && typeof plugin.writeSensitive === 'function' ? plugin : null;
  }

  async writeText(text: string, options?: ClipboardWriteOptions): Promise<void> {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }

    const timeoutMs = options?.autoClearMs !== undefined ? options.autoClearMs : 20000;
    const nativePlugin = this.getNativeClipboardPlugin();

    if (nativePlugin) {
      await nativePlugin.writeSensitive({ text, autoClearMs: timeoutMs });
    } else if (navigator.clipboard?.writeText) {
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

    this.lastWrittenHash = await this.hashText(text);
    logger.debug('Copied text to clipboard (hash-only tracking)', { component: 'WebClipboardPort' });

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

  private pendingClearOnFocus = false;
  private focusRetryCleanup: (() => void) | null = null;

  private scheduleRetryOnFocus(): void {
    this.pendingClearOnFocus = true;
    if (this.focusRetryCleanup || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }
    const retry = () => {
      if (document.visibilityState !== 'visible' || !this.pendingClearOnFocus) return;
      this.pendingClearOnFocus = false;
      if (this.focusRetryCleanup) {
        this.focusRetryCleanup();
        this.focusRetryCleanup = null;
      }
      void this.tryClear()
        .then((result) => {
          if (result === 'cleared') this.onLateClear?.('cleared_late');
          if (result === 'refused') this.onLateClear?.('not_cleared');
        })
        .catch(() => this.onLateClear?.('not_cleared'));
    };
    document.addEventListener('visibilitychange', retry);
    window.addEventListener('focus', retry);
    this.focusRetryCleanup = () => {
      document.removeEventListener('visibilitychange', retry);
      window.removeEventListener('focus', retry);
    };
  }

  async clear(): Promise<void> {
    await this.tryClear();
  }

  private async tryClear(): Promise<'cleared' | 'nothing_to_clear' | 'refused'> {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }

    if (this.lastWrittenHash === null && !this.pendingClearOnFocus) {
      return 'nothing_to_clear';
    }

    const expectedHash = this.lastWrittenHash;
    this.lastWrittenHash = null;

    if (expectedHash && navigator.clipboard?.readText) {
      try {
        const current = await navigator.clipboard.readText();
        const currentHash = await this.hashText(current);
        if (currentHash !== expectedHash) {
          this.pendingClearOnFocus = false;
          return 'nothing_to_clear';
        }
      } catch {
        // readText permission may not be granted; proceed with clearing best-effort
      }
    }

    const nativePlugin = this.getNativeClipboardPlugin();
    if (nativePlugin && typeof nativePlugin.clear === 'function') {
      await nativePlugin.clear();
      this.pendingClearOnFocus = false;
      return 'cleared';
    }

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText('');
        this.pendingClearOnFocus = false;
        return 'cleared';
      } catch {
        if (expectedHash) this.lastWrittenHash = expectedHash;
        this.scheduleRetryOnFocus();
        return 'refused';
      }
    }
    return 'refused';
  }

  hasActiveClearTimer(): boolean {
    return this.clearTimer !== null;
  }
}

export const webClipboard = new WebClipboardPort();
