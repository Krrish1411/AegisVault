export type LockMode = '5m' | '10m' | 'every_fill';
export type ThemeMode = 'dark' | 'light' | 'system';
export type ViewMode = 'popup' | 'fulltab';
export type FilterCategory = 'all' | 'favorites' | 'logins' | 'totp' | 'cards' | 'notes';

export interface ExtensionLoginSummary {
  id: string;
  title: string;
  username: string;
  hasTotp: boolean;
  favorite?: boolean;
  urls: readonly string[];
  lastUsedAt?: string | null;
  updatedAt?: string;
}

export interface OtherItemSummary {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  favorite: boolean;
  brandOrHint?: string;
  updatedAt?: string;
}

export interface ItemDetailResponse {
  ok: boolean;
  locked?: boolean;
  error?: string;
  item?: {
    id: string;
    type: string;
    title: string;
    favorite: boolean;
    updatedAt: string;
    lastUsedAt?: string | null;
    username?: string;
    password?: string;
    urls?: readonly string[];
    totpSecret?: string;
    notes?: string;
    cardholderName?: string;
    cardNumber?: string;
    expiryMonth?: string;
    expiryYear?: string;
    cvv?: string;
    pin?: string;
    noteContent?: string;
  };
}

export interface StatusResponse {
  ok: boolean;
  hasVault: boolean;
  isUnlocked: boolean;
  vaultName: string;
  itemCount: number;
  cardsCount?: number;
  notesCount?: number;
  hasPin?: boolean;
  lockMode?: LockMode;
  theme?: ThemeMode;
  backupDate?: string | null;
  pendingCount?: number;
}

/** Only http and https addresses are opened, so a saved "javascript:" value can't run. */
export function toOpenableUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function getHostname(raw: string | undefined): string {
  if (!raw?.trim()) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return raw.trim();
  }
}

const MONOGRAM_TONES = [
  { bg: 'rgba(14, 165, 233, 0.16)', fg: '#38bdf8' },
  { bg: 'rgba(34, 197, 94, 0.16)', fg: '#4ade80' },
  { bg: 'rgba(168, 85, 247, 0.16)', fg: '#c084fc' },
  { bg: 'rgba(245, 158, 11, 0.16)', fg: '#fbbf24' },
  { bg: 'rgba(244, 63, 94, 0.16)', fg: '#fb7185' },
  { bg: 'rgba(20, 184, 166, 0.16)', fg: '#2dd4bf' },
];

export function getMonogram(title: string): { initials: string; bg: string; fg: string } {
  const clean = (title || 'A').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0]![0]}${words[1]![0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  const tone = MONOGRAM_TONES[hash % MONOGRAM_TONES.length]!;
  return { initials, bg: tone.bg, fg: tone.fg };
}
