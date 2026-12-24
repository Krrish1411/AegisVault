import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WebClipboardPort } from './WebClipboardPort';

describe('WebClipboardPort hash-only tracking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('stores only a hash of copied text and clears clipboard only when hashes match', async () => {
    let clipboardContent = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn(async (val: string) => {
          clipboardContent = val;
        }),
        readText: vi.fn(async () => clipboardContent),
      },
    });

    const port = new WebClipboardPort();
    await port.writeText('SuperSecretPassword!', { autoClearMs: 0 });

    // Ensure plaintext is not stored anywhere on the instance
    const serializedState = JSON.stringify(port);
    expect(serializedState).not.toContain('SuperSecretPassword!');

    // If user copied something else, clear() should NOT overwrite it
    clipboardContent = 'UserCopiedSomethingElse';
    await port.clear();
    expect(clipboardContent).toBe('UserCopiedSomethingElse');

    // If clipboard still holds our secret, clear() wipes it
    await port.writeText('AnotherSecret!', { autoClearMs: 0 });
    await port.clear();
    expect(clipboardContent).toBe('');
  });
});

describe('WebClipboardPort late clear', () => {
  it('says so when the clipboard could only be cleared after coming back', async () => {
    const port = new WebClipboardPort();
    const seen: string[] = [];
    port.setLateClearHandler((result) => seen.push(result));
    let blocked = false;
    let value = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (blocked) throw new Error('Document is not focused');
          value = text;
        },
        readText: async () => {
          if (blocked) throw new Error('Document is not focused');
          return value;
        },
      },
    });

    await port.writeText('Fake-1', { autoClearMs: 0 });
    blocked = true;
    await port.clear();
    expect(value).toBe('Fake-1');
    expect(seen).toEqual([]);

    blocked = false;
    window.dispatchEvent(new Event('focus'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(value).toBe('');
    expect(seen).toEqual(['cleared_late']);
  });
});
