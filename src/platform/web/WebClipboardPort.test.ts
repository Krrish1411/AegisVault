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
