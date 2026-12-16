import { describe, it, expect } from 'vitest';
import { formatCardNumber, formatPan } from '@/domain/cards/cardHelpers';
import { computeCaretPreservingDigitsFormat } from './caretInput';

describe('caretInput', () => {
  it('preserves caret position when editing the middle of a card number', () => {
    const prev = '4111 2222 3333 4444';
    // User placed cursor after "4111 9" and inserted "9"
    const raw = '4111 92222 3333 4444';
    const result = computeCaretPreservingDigitsFormat(raw, 6, prev, formatCardNumber);
    expect(result.value).toBe('4111 9222 2333 3444 4');
    expect(result.caret).toBe(6);
  });

  it('allows backspacing across a formatting space by deleting the preceding digit', () => {
    const prev = '4111 2222';
    // Backspace deleted the space at index 4 -> caret now at 4
    const raw = '41112222';
    const result = computeCaretPreservingDigitsFormat(raw, 4, prev, formatCardNumber);
    expect(result.value).toBe('4112 222');
    expect(result.caret).toBe(3);
  });

  it('preserves caret position for alphanumeric PAN inputs', () => {
    const prev = 'ABCDE1234F';
    const raw = 'ABXCDE1234F';
    const result = computeCaretPreservingDigitsFormat(
      raw,
      3,
      prev,
      formatPan,
      /[a-zA-Z0-9]/
    );
    expect(result.value).toBe('ABXCDE1234');
    expect(result.caret).toBe(3);
  });
});
