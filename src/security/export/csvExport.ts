import type { VaultItemEnvelope } from '@/domain/vault/types';

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV/spreadsheet formula injection (OWASP CWE-1236).
  // A real leading apostrophe is escaped too, so the importer can always undo exactly one.
  if (/^['=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports decrypted vault items to an RFC 4180 CSV string prefixed with a UTF-8 BOM
 * so Microsoft Excel and LibreOffice Calc open non-ASCII characters cleanly.
 */
export function buildVaultCsv(items: readonly VaultItemEnvelope[]): string {
  const headers = [
    'Title',
    'Type',
    'Username / ID',
    'Password / Secret',
    'URL / Endpoint',
    '2FA / TOTP Secret',
    'Card / Account Number',
    'Expiry / IFSC',
    'CVV / PIN',
    'Notes',
    'Favorite',
    'Updated At',
  ];

  const rows = items
    .filter((i) => !i.archived)
    .map((item) => {
      const p = (item.payload ?? {}) as Record<string, unknown>;
      const username =
        p.username ?? p.netBankingUserId ?? p.upiId ?? p.accountHolderName ?? p.cardholderName ?? '';
      const secret =
        p.password ??
        p.netBankingPassword ??
        p.profilePassword ??
        p.seedPhrase ??
        p.privateKey ??
        p.apiSecret ??
        p.secret ??
        '';
      const rawUrls = Array.isArray(p.urls)
        ? p.urls.map((u) => String(u).trim()).filter(Boolean).join(' ; ')
        : p.urls;
      const url = rawUrls ?? p.loginUrl ?? p.website ?? p.endpoint ?? '';
      const totp = p.totpSecret ?? p.totp ?? '';
      const number = p.cardNumber ?? p.accountNumber ?? p.panNumber ?? p.aadhaarNumber ?? '';
      const secondary =
        p.expiryMonth && p.expiryYear
          ? `${p.expiryMonth}/${p.expiryYear}`
          : (p.ifscCode ?? p.blockchain ?? '');
      const pin = p.cvv ?? p.pin ?? p.atmPin ?? p.upiPin ?? p.mpin ?? '';
      const notes = p.notes ?? '';

      return [
        item.title,
        item.type,
        username,
        secret,
        url,
        totp,
        number,
        secondary,
        pin,
        notes,
        item.favorite ? 'Yes' : 'No',
        item.updatedAt,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
}
