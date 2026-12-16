import type * as React from 'react';

/**
 * Computes the next formatted value and caret position for grouped digit inputs
 * (e.g., card numbers "4111 2222 3333 4444") so cursor movement and Backspace
 * in the middle of the string never jump the caret to the end.
 */
export function computeCaretPreservingDigitsFormat(
  rawValue: string,
  selectionStart: number | null,
  previousFormatted: string,
  formatter: (raw: string) => string,
  tokenRegex: RegExp = /[0-9]/
): { value: string; caret: number } {
  const cursor = selectionStart ?? rawValue.length;

  // Handle Backspace directly across a separator space: remove the character BEFORE the space
  const isDeletion = rawValue.length < previousFormatted.length;
  let effectiveRaw = rawValue;
  let digitsBeforeCursor = 0;

  if (
    isDeletion &&
    previousFormatted[cursor] === ' ' &&
    rawValue === previousFormatted.slice(0, cursor) + previousFormatted.slice(cursor + 1)
  ) {
    // Find last digit before cursor and strip it
    let removeIdx = cursor - 1;
    while (removeIdx >= 0 && !tokenRegex.test(previousFormatted[removeIdx] ?? '')) {
      removeIdx--;
    }
    if (removeIdx >= 0) {
      effectiveRaw = rawValue.slice(0, removeIdx) + rawValue.slice(removeIdx + 1);
      for (let i = 0; i < removeIdx; i++) {
        if (tokenRegex.test(effectiveRaw[i] ?? '')) digitsBeforeCursor++;
      }
    }
  } else {
    for (let i = 0; i < cursor; i++) {
      if (tokenRegex.test(rawValue[i] ?? '')) {
        digitsBeforeCursor++;
      }
    }
  }

  const nextValue = formatter(effectiveRaw);

  if (digitsBeforeCursor === 0) {
    return { value: nextValue, caret: 0 };
  }

  let seen = 0;
  let nextCaret = nextValue.length;
  for (let i = 0; i < nextValue.length; i++) {
    if (tokenRegex.test(nextValue[i] ?? '')) {
      seen++;
      if (seen === digitsBeforeCursor) {
        nextCaret = i + 1;
        break;
      }
    }
  }

  return { value: nextValue, caret: nextCaret };
}

/**
 * Handles controlled React input onChange with caret restoration.
 */
export function applyCaretPreservingFormat(
  e: React.ChangeEvent<HTMLInputElement>,
  previousFormatted: string,
  formatter: (raw: string) => string,
  onUpdate: (nextValue: string) => void,
  tokenRegex: RegExp = /[0-9]/
): void {
  const target = e.target;
  const { value, caret } = computeCaretPreservingDigitsFormat(
    target.value,
    target.selectionStart,
    previousFormatted,
    formatter,
    tokenRegex
  );
  onUpdate(value);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      try {
        if (document.activeElement === target) {
          target.setSelectionRange(caret, caret);
        }
      } catch {
        // ignore inputs that don't support setSelectionRange
      }
    });
  }
}
