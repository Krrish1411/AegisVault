import { COMMON_COMPROMISED_PASSWORDS } from '@/domain/security-center/commonPasswords';

/**
 * Master password policy.
 * A password is accepted when it is long enough, isn't built around a common password,
 * and has at least 60 bits by a deliberately cautious estimate. Mixed character classes are
 * not required, so a phrase of five random words passes and "Password123!" does not.
 */
export const MIN_MASTER_PASSWORD_LENGTH = 12;
export const MIN_MASTER_PASSWORD_BITS = 60;

export interface PasswordRequirements {
  readonly minLength: boolean;
  readonly notCommon: boolean;
  readonly strongEnough: boolean;
}

export type MasterPasswordStrength = 'too_weak' | 'fair' | 'strong' | 'very_strong';

export interface PasswordValidationResult {
  readonly isValid: boolean;
  /** 0 to 4, for the meter */
  readonly score: number;
  readonly estimatedBits: number;
  readonly strength: MasterPasswordStrength;
  readonly requirements: PasswordRequirements;
  readonly errors: readonly string[];
}

const APP_WORDS = ['aegis', 'vault', 'aegisvault', 'masterpassword', 'master'];
const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const LEET: Readonly<Record<string, string>> = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't' };

const KNOWN_WORDS: readonly string[] = [...COMMON_COMPROMISED_PASSWORDS, ...APP_WORDS]
  .filter((w) => w.length >= 4 && /^[a-z]+$/.test(w))
  .sort((a, b) => b.length - a.length);

function unleet(text: string): string {
  return Array.from(text, (ch) => LEET[ch] ?? ch).join('');
}

function sequenceLengthAt(lower: string, start: number): number {
  let best = 0;
  for (const row of SEQUENCES) {
    for (const seq of [row, Array.from(row).reverse().join('')]) {
      const from = seq.indexOf(lower[start] ?? '');
      if (from === -1) continue;
      let n = 1;
      while (start + n < lower.length && from + n < seq.length && lower[start + n] === seq[from + n]) n++;
      best = Math.max(best, n);
    }
  }
  return best;
}

/** Cautious guess of how many bits an attacker with word lists and patterns has to search. */
export function estimatePasswordBits(password: string): number {
  if (!password) return 0;
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 33;
  const bitsPerChar = Math.log2(Math.max(10, pool));

  const chars = Array.from(password);
  const lower = chars.map((c) => c.toLowerCase()).join('');
  const plain = unleet(lower);
  const seenWords = new Set<string>();
  let bits = 0;
  let i = 0;

  while (i < lower.length) {
    const known = KNOWN_WORDS.find((w) => plain.startsWith(w, i));
    if (known) {
      bits += seenWords.has(known) ? 1 : 8;
      seenWords.add(known);
      i += known.length;
      continue;
    }

    let repeat = 1;
    while (lower[i + repeat] === lower[i]) repeat++;
    if (repeat >= 3) {
      bits += bitsPerChar + 1;
      i += repeat;
      continue;
    }

    const seq = sequenceLengthAt(lower, i);
    if (seq >= 3) {
      bits += 5;
      i += seq;
      continue;
    }

    const year = /^(19|20)\d\d/.exec(lower.slice(i));
    if (year) {
      bits += 6;
      i += 4;
      continue;
    }

    // A run of letters that could be a word is worth one word from a large list, not letter by letter
    const run = /^[a-z]+/.exec(lower.slice(i))?.[0] ?? '';
    const casing = password.slice(i, i + run.length);
    const plainCasing = /^[A-Z]?[a-z]+$|^[A-Z]+$/.test(casing);
    if (run.length >= 3 && plainCasing && /[aeiouy]/.test(run)) {
      const asLetters = run.length * Math.log2(26);
      const asWord = 13 + Math.max(0, run.length - 9) * 2;
      bits += seenWords.has(run) ? 1 : Math.min(asLetters, asWord);
      seenWords.add(run);
      i += run.length;
      continue;
    }

    bits += lower[i] === ' ' || lower[i] === '-' ? 0.5 : bitsPerChar;
    i++;
  }

  return Math.round(bits);
}

function isBuiltOnCommonPassword(password: string): boolean {
  const lower = password.toLowerCase().trim();
  const core = unleet(lower.replace(/[^a-z]+$/, '').replace(/^[^a-z]+/, ''));
  return (
    COMMON_COMPROMISED_PASSWORDS.has(lower) ||
    COMMON_COMPROMISED_PASSWORDS.has(core) ||
    APP_WORDS.includes(core)
  );
}

export function validateMasterPassword(password: string): PasswordValidationResult {
  const estimatedBits = estimatePasswordBits(password);
  const requirements: PasswordRequirements = {
    minLength: Array.from(password).length >= MIN_MASTER_PASSWORD_LENGTH,
    notCommon: password.length > 0 && !isBuiltOnCommonPassword(password),
    strongEnough: estimatedBits >= MIN_MASTER_PASSWORD_BITS,
  };

  const errors: string[] = [];
  if (!requirements.minLength) errors.push(`Use at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`);
  if (!requirements.notCommon) errors.push('This is a common password with small changes. Attackers try those first.');
  if (!requirements.strongEnough) errors.push('Too easy to guess. Try five random words, like a short nonsense sentence.');

  const strength: MasterPasswordStrength =
    errors.length > 0
      ? 'too_weak'
      : estimatedBits >= 100
        ? 'very_strong'
        : estimatedBits >= 75
          ? 'strong'
          : 'fair';
  const score = strength === 'very_strong' ? 4 : strength === 'strong' ? 3 : strength === 'fair' ? 2 : password ? 1 : 0;

  return { isValid: errors.length === 0, score, estimatedBits, strength, requirements, errors };
}
