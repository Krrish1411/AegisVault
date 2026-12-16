import type { SelectOption } from '@/ui/primitives/CustomSelect';
import type { VaultItemType } from '@/domain/vault/types';

export const ITEM_TYPE_SELECT_OPTIONS: readonly SelectOption<VaultItemType>[] = [
  // Credentials
  { value: 'login', label: 'Website / Login Account', group: 'Credentials' },
  { value: 'email', label: 'Email Account', group: 'Credentials' },
  { value: 'application', label: 'Software / App License', group: 'Credentials' },
  { value: 'bank_login', label: 'Bank NetBanking Login', group: 'Credentials' },
  // Cards & Banking
  { value: 'bank_account', label: 'Bank Account (Full Indian & Global)', group: 'Cards & Banking' },
  { value: 'credit_card', label: 'Credit Card', group: 'Cards & Banking' },
  { value: 'debit_card', label: 'Debit Card', group: 'Cards & Banking' },
  { value: 'bank_profile', label: 'Bank Profile / Beneficiary Auth', group: 'Cards & Banking' },
  { value: 'upi', label: 'UPI / VPA Handle', group: 'Cards & Banking' },
  { value: 'upi_pin', label: 'UPI PIN', group: 'Cards & Banking' },
  { value: 'atm_pin', label: 'ATM / Card PIN', group: 'Cards & Banking' },
  // Identity & Documents
  { value: 'address', label: 'Address & Persona (Real / Burner)', group: 'Identity & Documents' },
  { value: 'identity', label: 'Personal Identity Profile', group: 'Identity & Documents' },
  { value: 'document', label: 'Document / Cancelled Cheque Record', group: 'Identity & Documents' },
  { value: 'pan', label: 'PAN Card (India)', group: 'Identity & Documents' },
  { value: 'aadhaar', label: 'Aadhaar Card (India)', group: 'Identity & Documents' },
  { value: 'passport', label: 'Passport', group: 'Identity & Documents' },
  { value: 'driving_license', label: 'Driving License', group: 'Identity & Documents' },
  { value: 'voter_id', label: 'Voter ID (EPIC)', group: 'Identity & Documents' },
  { value: 'tax_id', label: 'Tax ID / SSN / TIN', group: 'Identity & Documents' },
  { value: 'insurance', label: 'Insurance Policy', group: 'Identity & Documents' },
  { value: 'emergency_contact', label: 'Emergency Contact', group: 'Identity & Documents' },
  // Crypto & Developer Keys
  { value: 'totp', label: 'Authenticator / TOTP Key', group: 'Crypto & Developer Keys' },
  { value: 'wallet_seed', label: 'Crypto Wallet Seed Phrase', group: 'Crypto & Developer Keys' },
  { value: 'private_key', label: 'Cryptographic Private Key', group: 'Crypto & Developer Keys' },
  { value: 'api_key', label: 'API Key & Secret', group: 'Crypto & Developer Keys' },
  { value: 'ssh_key', label: 'SSH Key Pair', group: 'Crypto & Developer Keys' },
  { value: 'custom', label: 'Custom Secret Record', group: 'Crypto & Developer Keys' },
];

export const BANK_ACCOUNT_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'savings', label: 'Savings Account' },
  { value: 'current', label: 'Current / Checking Account' },
  { value: 'salary', label: 'Salary Account' },
  { value: 'fixed_deposit', label: 'Fixed Deposit (FD)' },
];

export const DOCUMENT_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'cancelled_cheque', label: 'Cancelled Cheque' },
  { value: 'passbook', label: 'Bank Passbook Copy' },
  { value: 'id_card', label: 'National ID / Aadhaar' },
  { value: 'passport', label: 'Passport Scan' },
  { value: 'tax_return', label: 'Tax Return / Form 16' },
  { value: 'financial', label: 'Financial Statement' },
  { value: 'contract', label: 'Legal Contract' },
  { value: 'certificate', label: 'Certificate' },
  { value: 'medical', label: 'Medical Record' },
  { value: 'other', label: 'Other Document' },
];

export const TOTP_ALGORITHM_OPTIONS: readonly SelectOption[] = [
  { value: 'SHA1', label: 'SHA-1 (Standard)' },
  { value: 'SHA256', label: 'SHA-256' },
  { value: 'SHA512', label: 'SHA-512' },
];

export const TOTP_DIGITS_OPTIONS: readonly SelectOption[] = [
  { value: '6', label: '6 digits' },
  { value: '8', label: '8 digits' },
];

export const WALLET_CHAIN_OPTIONS: readonly SelectOption[] = [
  { value: 'ethereum', label: 'Ethereum / EVM (MetaMask, Ledger)' },
  { value: 'bitcoin', label: 'Bitcoin (BTC)' },
  { value: 'solana', label: 'Solana (Phantom, Solflare)' },
  { value: 'cosmos', label: 'Cosmos (Keplr)' },
  { value: 'polygon', label: 'Polygon' },
  { value: 'multi', label: 'Multi-Chain HD Wallet' },
  { value: 'other', label: 'Other Blockchain' },
];

export const PRIVATE_KEY_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'ethereum', label: 'Ethereum / secp256k1 (0x…)' },
  { value: 'solana', label: 'Solana / Ed25519 (Base58)' },
  { value: 'bitcoin', label: 'Bitcoin WIF / SegWit' },
  { value: 'secp256k1', label: 'Generic secp256k1' },
  { value: 'ed25519', label: 'Generic Ed25519' },
  { value: 'rsa', label: 'RSA Private Key' },
  { value: 'other', label: 'Other Key Format' },
];

export const TAX_ID_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'tin', label: 'TIN / Taxpayer ID' },
  { value: 'ssn', label: 'SSN (Social Security Number)' },
  { value: 'ein', label: 'EIN (Employer ID)' },
  { value: 'other', label: 'Other Tax Identifier' },
];

export const INSURANCE_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'health', label: 'Health Insurance' },
  { value: 'life', label: 'Life / Term Insurance' },
  { value: 'vehicle', label: 'Vehicle Insurance' },
  { value: 'home', label: 'Home / Property Insurance' },
  { value: 'travel', label: 'Travel Insurance' },
  { value: 'other', label: 'Other Policy' },
];

/**
 * Minimal mandatory field validation per item type so empty records are prevented
 * while keeping non-essential fields cleanly optional.
 */
export function validateItemRequiredFields(
  itemType: VaultItemType,
  title: string,
  fields: Record<string, string>
): string | null {
  if (!title.trim()) {
    return 'Record title is required.';
  }

  const req = (key: string, label: string) =>
    !fields[key]?.trim() ? `${label} is required.` : null;

  switch (itemType) {
    case 'login':
    case 'email':
    case 'application':
    case 'bank_login':
      return req('password', 'Password');
    case 'bank_profile':
      return req('profilePassword', 'Profile Password');
    case 'credit_card':
    case 'debit_card':
      return req('cardNumber', 'Card Number');
    case 'bank_account':
      return req('bankName', 'Bank Name') ?? req('accountNumber', 'Account Number');
    case 'upi':
      return req('upiId', 'UPI ID / VPA');
    case 'upi_pin':
      return req('upiPin', 'UPI PIN');
    case 'atm_pin':
      return req('pin', 'ATM PIN');
    case 'address':
    case 'identity':
      return req('fullName', 'Full Name');
    case 'pan':
      return req('panNumber', 'PAN Number');
    case 'aadhaar':
      return req('aadhaarNumber', '12-digit Aadhaar Number');
    case 'passport':
      return req('passportNumber', 'Passport Number');
    case 'driving_license':
      return req('licenseNumber', 'Driving License Number');
    case 'voter_id':
      return req('epicNumber', 'Voter ID / EPIC Number');
    case 'tax_id':
      return req('taxIdNumber', 'Tax ID Number');
    case 'insurance':
      return req('policyNumber', 'Policy Number');
    case 'emergency_contact':
      return req('contactName', 'Contact Name') ?? req('primaryPhone', 'Primary Phone');
    case 'secure_note':
      return req('content', 'Note Content');
    case 'totp':
      return req('secret', 'Base32 Secret Key');
    case 'wallet_seed':
      return req('seedPhrase', 'Seed Phrase');
    case 'private_key':
    case 'ssh_key':
      return req('privateKey', 'Private Key');
    case 'api_key':
      return req('apiKey', 'API Key');
    case 'document':
    case 'custom':
    default:
      return null;
  }
}

export const BANK_LINKABLE_TYPES = new Set<VaultItemType>([
  'bank_login',
  'bank_profile',
  'debit_card',
  'upi',
  'upi_pin',
  'atm_pin',
]);
