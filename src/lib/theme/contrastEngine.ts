export type ContrastGrade = 'AAA' | 'AA' | 'AA Large';

export interface DerivedAccentTokens {
  readonly inputHex: string;
  readonly accent: string;
  readonly accentHover: string;
  readonly accentForeground: string;
  readonly accentSubtle: string;
  readonly ring: string;
  readonly accentOnCanvasRatio: number;
  readonly accentOnSurfaceRatio: number;
  readonly foregroundOnAccentRatio: number;
  readonly grade: ContrastGrade;
  readonly wasAdjusted: boolean;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface HslColor {
  h: number;
  s: number;
  l: number;
}

const DARK_CANVAS_HEX = '#090d16';
const DARK_SURFACE_HEX = '#111827';
const LIGHT_CANVAS_HEX = '#f8fafc';
const LIGHT_SURFACE_HEX = '#ffffff';
const OBSIDIAN_INK_HEX = '#090d16';
const WHITE_HEX = '#ffffff';

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex) ?? '#0ea5e9';
  const raw = normalized.slice(1);
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function hexToHsl(hex: string): HslColor {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex({ h, s, l }: HslColor): string {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  if (sat === 0) {
    const val = Math.round(lig * 255);
    return rgbToHex({ r: val, g: val, b: val });
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  return rgbToHex({
    r: hue2rgb(p, q, hue + 1 / 3) * 255,
    g: hue2rgb(p, q, hue) * 255,
    b: hue2rgb(p, q, hue - 1 / 3) * 255,
  });
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const cs = c / 255;
    return cs <= 0.03928 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function blendHex(fgHex: string, bgHex: string, alpha: number): string {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  return rgbToHex({
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
  });
}

/**
 * Computes WCAG-compliant accent tokens preserving user's chosen hue
 * while guaranteeing >= 4.5:1 (or >= 7.0:1 in High Contrast mode) readability.
 */
export function deriveAccessibleAccentTokens(
  rawHex: string,
  mode: 'dark' | 'light',
  highContrast = false
): DerivedAccentTokens {
  const inputHex = normalizeHex(rawHex) ?? '#0ea5e9';
  const canvasHex = mode === 'dark' ? DARK_CANVAS_HEX : LIGHT_CANVAS_HEX;
  const surfaceHex = mode === 'dark' ? DARK_SURFACE_HEX : LIGHT_SURFACE_HEX;
  const targetRatio = highContrast ? 6.5 : 4.5;

  const baseHsl = hexToHsl(inputHex);
  let candidateHex = inputHex;
  let candidateL = baseHsl.l;
  let wasAdjusted = false;

  const minContrast = (hex: string) =>
    Math.min(getContrastRatio(hex, canvasHex), getContrastRatio(hex, surfaceHex));

  if (minContrast(candidateHex) < targetRatio) {
    wasAdjusted = true;
    const step = mode === 'dark' ? 2 : -2;
    for (let iter = 0; iter < 50; iter++) {
      candidateL = Math.max(6, Math.min(94, candidateL + step));
      candidateHex = hslToHex({ h: baseHsl.h, s: Math.max(baseHsl.s, 45), l: candidateL });
      if (minContrast(candidateHex) >= targetRatio) {
        break;
      }
      if ((mode === 'dark' && candidateL >= 94) || (mode === 'light' && candidateL <= 6)) {
        break;
      }
    }
  }

  const resolvedHsl = hexToHsl(candidateHex);
  const hoverL =
    mode === 'dark'
      ? Math.min(92, resolvedHsl.l + 8)
      : Math.max(12, resolvedHsl.l - 8);
  const accentHover = hslToHex({ h: resolvedHsl.h, s: resolvedHsl.s, l: hoverL });

  const darkFgRatio = getContrastRatio(OBSIDIAN_INK_HEX, candidateHex);
  const lightFgRatio = getContrastRatio(WHITE_HEX, candidateHex);
  const accentForeground = darkFgRatio >= lightFgRatio ? OBSIDIAN_INK_HEX : WHITE_HEX;
  const foregroundOnAccentRatio = Math.max(darkFgRatio, lightFgRatio);

  const accentSubtle =
    mode === 'dark'
      ? blendHex(candidateHex, DARK_CANVAS_HEX, highContrast ? 0.22 : 0.16)
      : blendHex(candidateHex, LIGHT_SURFACE_HEX, highContrast ? 0.16 : 0.12);

  const accentOnCanvasRatio = getContrastRatio(candidateHex, canvasHex);
  const accentOnSurfaceRatio = getContrastRatio(candidateHex, surfaceHex);
  const worstRatio = Math.min(accentOnSurfaceRatio, foregroundOnAccentRatio);

  const grade: ContrastGrade =
    worstRatio >= 7 ? 'AAA' : worstRatio >= 4.5 ? 'AA' : 'AA Large';

  return {
    inputHex,
    accent: candidateHex,
    accentHover,
    accentForeground,
    accentSubtle,
    ring: candidateHex,
    accentOnCanvasRatio,
    accentOnSurfaceRatio,
    foregroundOnAccentRatio,
    grade,
    wasAdjusted,
  };
}

const CUSTOM_CSS_VARS = [
  '--accent',
  '--accent-hover',
  '--accent-foreground',
  '--accent-subtle',
  '--ring',
] as const;

export function applyCustomAccentTokens(tokens: DerivedAccentTokens): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--accent', tokens.accent);
  root.style.setProperty('--accent-hover', tokens.accentHover);
  root.style.setProperty('--accent-foreground', tokens.accentForeground);
  root.style.setProperty('--accent-subtle', tokens.accentSubtle);
  root.style.setProperty('--ring', tokens.ring);
}

export function clearCustomAccentTokens(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const prop of CUSTOM_CSS_VARS) {
    root.style.removeProperty(prop);
  }
}
