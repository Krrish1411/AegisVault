import { Capacitor } from '@capacitor/core';
import sodium from 'libsodium-wrappers-sumo';
import type { ClipboardPort, ClipboardWriteOptions } from '../ports/ClipboardPort';
import { logger } from '@/lib/logger';

interface NativeAegisClipboardPlugin {
  writeSensitive(options: { text: string; autoClearMs?: number }): Promise<void>;
  clear(): Promise<void>;
}

export class WebClipboardPort implements ClipboardPort {
  private clearTimer: ReturnType<typeof setTimeout> | null = null;
  private lastWrittenHash: string | null = null;

  private async hashText(text: string): Promise<string> {
    const data = new TextEncoder().encode(text);
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    await sodium.ready;
    const blake = sodium.crypto_generichash(32, sodium.from_string(text), null);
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

  async clear(): Promise<void> {
    if (this.clearTimer) {
      clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }

    if (this.lastWrittenHash === null) {
      return;
    }

    const expectedHash = this.lastWrittenHash;
    this.lastWrittenHash = null;

    if (navigator.clipboard?.readText) {
      try {
        const current = await navigator.clipboard.readText();
        const currentHash = await this.hashText(current);
        if (currentHash !== expectedHash) {
          return;
        }
      } catch {
        // readText permission may not be granted; proceed with clearing best-effort
      }
    }

    const nativePlugin = this.getNativeClipboardPlugin();
    if (nativePlugin && typeof nativePlugin.clear === 'function') {
      await nativePlugin.clear();
      return;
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
