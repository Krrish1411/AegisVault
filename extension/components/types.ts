import type { PasswordHistoryEntry, VaultItemType } from '@aegis/domain/vault/types';

export type LockMode = '5m' | '10m' | 'every_fill';
export type ThemeMode = 'dark' | 'light' | 'system';
export type PaletteMode = 'luma' | 'proton';
export type ViewMode = 'popup' | 'fulltab';
export type SortMode = 'recent' | 'title' | 'updated';

export type VaultCategory =
  | 'dashboard'
  | 'all'
  | 'favorites'
  | 'passwords'
  | 'banking'
  | 'cards'
  | 'identity'
  | 'notes'
  | 'developer'
  | 'health'
  | 'generator'
  | 'import'
  | 'settings';

export type ItemCategoryBucket =
  | 'passwords'
  | 'banking'
  | 'cards'
  | 'identity'
  | 'notes'
  | 'developer';

export interface CategoryCounts {
  all: number;
  favorites: number;
  passwords: number;
  banking: number;
  cards: number;
  identity: number;
  notes: number;
  developer: number;
}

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

export interface UniversalItemSummary {
  id: string;
  type: VaultItemType;
  category: ItemCategoryBucket;
  title: string;
  subtitle: string;
  badge: string;
  favorite: boolean;
  hasTotp: boolean;
  urls: readonly string[];
  lastUsedAt?: string | null;
  updatedAt: string;
  cardBrand?: string;
  cardLast4?: string;
  bankName?: string;
}

export interface FullItemRecord {
  id: string;
  type: VaultItemType;
  category: ItemCategoryBucket;
  title: string;
  favorite: boolean;
  tags: readonly string[];
  payload: Record<string, unknown>;
  passwordHistory: readonly PasswordHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string | null;
}

export interface HealthSummaryResponse {
  ok: boolean;
  locked?: boolean;
  score: number;
  totalLogins: number;
  weakIds: string[];
  reusedGroups: Array<{ passwordHash: string; itemIds: string[] }>;
  oldPasswordIds: string[];
  missingTotpCount: number;
  itemsById: Record<string, { id: string; title: string; subtitle: string; type: VaultItemType; updatedAt: string }>;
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
  counts?: CategoryCounts;
  hasPin?: boolean;
  lockMode?: LockMode;
  theme?: ThemeMode;
  palette?: PaletteMode;
  backupDate?: string | null;
  pendingCount?: number;
}

export const CATEGORY_ITEM_TYPES: Record<ItemCategoryBucket, ReadonlySet<string>> = {
  passwords: new Set(['login', 'email', 'application']),
  banking: new Set(['bank_account', 'bank_login', 'bank_profile', 'upi', 'upi_pin', 'atm_pin']),
  cards: new Set(['debit_card', 'credit_card']),
  identity: new Set([
    'identity',
    'address',
    'pan',
    'aadhaar',
    'passport',
    'driving_license',
    'voter_id',
    'tax_id',
    'insurance',
    'emergency_contact',
    'document',
  ]),
  notes: new Set(['secure_note']),
  developer: new Set(['api_key', 'ssh_key', 'wallet_seed', 'private_key', 'totp', 'custom']),
};

export function getCategoryForType(type: string): ItemCategoryBucket {
  for (const [cat, set] of Object.entries(CATEGORY_ITEM_TYPES) as Array<[ItemCategoryBucket, ReadonlySet<string>]>) {
    if (set.has(type)) return cat;
  }
  return 'developer';
}

export const ITEM_TYPE_LABELS: Record<string, string> = {
  login: 'Login',
  email: 'Email',
  application: 'App',
  bank_account: 'Bank Account',
  bank_login: 'NetBanking',
  bank_profile: 'Bank Profile',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  upi: 'UPI',
  upi_pin: 'UPI PIN',
  atm_pin: 'ATM PIN',
  identity: 'Identity',
  address: 'Address',
  pan: 'PAN Card',
  aadhaar: 'Aadhaar',
  passport: 'Passport',
  driving_license: 'Driving License',
  voter_id: 'Voter ID',
  tax_id: 'Tax ID',
  insurance: 'Insurance',
  emergency_contact: 'Emergency Contact',
  secure_note: 'Secure Note',
  totp: '2FA Token',
  api_key: 'API Key',
  ssh_key: 'SSH Key',
  wallet_seed: 'Wallet Seed',
  private_key: 'Private Key',
  document: 'Document',
  custom: 'Custom',
};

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

export function maskAadhaarNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `XXXX XXXX ${digits.slice(-4)}`;
}

export function detectSimpleCardBrand(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'VISA';
  if (/^5[1-5]|^2[2-7]/.test(digits)) return 'MASTERCARD';
  if (/^3[47]/.test(digits)) return 'AMEX';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RUPAY';
  if (/^6(?:011|5)/.test(digits)) return 'DISCOVER';
  return 'CARD';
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
