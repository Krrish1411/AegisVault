import { describe, it, expect } from 'vitest';
import {
  deriveAccessibleAccentTokens,
  getContrastRatio,
  normalizeHex,
} from './contrastEngine';

describe('contrastEngine', () => {
  it('normalizes 3-digit and 6-digit hex codes', () => {
    expect(normalizeHex('38bdf8')).toBe('#38bdf8');
    expect(normalizeHex('#F0A')).toBe('#ff00aa');
    expect(normalizeHex('invalid')).toBeNull();
  });

  it('auto-lightens overly dark accent colors in dark mode to meet WCAG >= 4.5:1', () => {
    const derived = deriveAccessibleAccentTokens('#1e1b4b', 'dark', false);
    expect(derived.wasAdjusted).toBe(true);
    expect(derived.accentOnCanvasRatio).toBeGreaterThanOrEqual(4.5);
    expect(derived.accentOnSurfaceRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('auto-darkens overly bright yellow accents in light mode to remain readable', () => {
    const derived = deriveAccessibleAccentTokens('#ffdd00', 'light', false);
    expect(derived.wasAdjusted).toBe(true);
    expect(derived.accentOnSurfaceRatio).toBeGreaterThanOrEqual(4.5);
    expect(derived.accentOnCanvasRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('chooses dark obsidian foreground on bright accents like neon cyan/yellow', () => {
    const derived = deriveAccessibleAccentTokens('#ffdd00', 'dark', false);
    expect(derived.accentForeground).toBe('#090d16');
    expect(getContrastRatio(derived.accentForeground, derived.accent)).toBeGreaterThanOrEqual(7);
  });

  it('enforces stricter contrast threshold in High Contrast mode', () => {
    const normal = deriveAccessibleAccentTokens('#0284c7', 'dark', false);
    const highContrast = deriveAccessibleAccentTokens('#0284c7', 'dark', true);
    expect(highContrast.accentOnSurfaceRatio).toBeGreaterThanOrEqual(6.5);
    expect(highContrast.accentOnSurfaceRatio).toBeGreaterThanOrEqual(normal.accentOnSurfaceRatio);
  });
});
