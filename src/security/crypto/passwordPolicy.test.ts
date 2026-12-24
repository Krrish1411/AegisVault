import { describe, expect, it } from 'vitest';
import { validateMasterPassword } from './passwordPolicy';

describe('validateMasterPassword', () => {
  it.each([
    '',
    'Password123!',
    'P@ssw0rd2024!',
    'Aegisvault1!',
    'Welcome@12345',
    'Qwertyuiop123!',
    'aaaaaaaaaaaaaaaa',
    'Summer2026!!',
    'correct horse',
    'password password password password',
    'Krish@20021122',
  ])('refuses %s', (pw) => {
    expect(validateMasterPassword(pw).isValid).toBe(false);
  });

  it.each([
    'correct horse battery staple lamp',
    'violin-tractor-lemon-orbit-candle',
    'Kx7#mQ2!vR9z',
    'q8Zr!2vLp0Ts#e',
    'नीला हाथी 47 चाँद पर नाचे',
  ])('accepts %s', (pw) => {
    expect(validateMasterPassword(pw).isValid).toBe(true);
  });

  it('gives a reason for every refusal', () => {
    expect(validateMasterPassword('Password123!').errors.length).toBeGreaterThan(0);
  });
});
