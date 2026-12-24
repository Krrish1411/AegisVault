import { ValidationError } from '@/lib/errors/VaultError';
import { generateSecureId } from '@/lib/security/ids';
import type { CustomField, VaultItemEnvelope, VaultFolder } from '@/domain/vault/types';

export type ExternalFormat =
  | 'bitwarden_json'
  | 'bitwarden_csv'
  | '1password_csv'
  | 'lastpass_csv'
  | 'dashlane_csv'
  | 'keepass_csv'
  | 'chrome_csv'
  | 'firefox_csv'
  | 'safari_csv'
  | 'proton_csv'
  | 'roboform_csv'
  | 'enpass_csv'
  | 'browser_csv'
  | 'generic_csv'
  | 'unknown';

/**
 * True only for files written by buildVaultCsv() in src/security/export/csvExport.ts.
 */
export function isAegisVaultCsvHeader(headers: readonly string[]): boolean {
  const clean = headers.map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  return clean.includes('username / id') && clean.includes('password / secret');
}

/**
 * Undoes the one leading apostrophe that buildVaultCsv() adds.
 * Never call this on another app's file: there, a leading apostrophe is part of the password.
 */
function unescapeAegisCsvCell(value: string): string {
  return /^'['=+\-@\t\r]/.test(value) ? value.slice(1) : value;
}

/**
 * Parses CSV text strictly following RFC 4180.
 * Handles multiline quoted fields, escaped quotes (""), commas, and mixed CRLF/LF line endings.
 * Returns every cell exactly as written. Throws if a quoted value never ends.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  let line = 1;
  let quoteOpenedOnLine = 1;
  const len = csvText.length;

  for (let i = 0; i < len; i++) {
    const char = csvText[i];
    if (char === '\n' || (char === '\r' && csvText[i + 1] !== '\n')) line++;

    if (char === '"') {
      if (inQuotes) {
        if (i + 1 < len && csvText[i + 1] === '"') {
          // Escaped quote: "" -> "
          currentCell += '"';
          i++; // Skip the second quote
        } else {
          // Closing quote
          inQuotes = false;
        }
      } else {
        // Opening quote
        inQuotes = true;
        quoteOpenedOnLine = line;
      }
    } else if (char === ',' && !inQuotes) {
      // Cell delimiter
      currentRow.push(currentCell);
      currentCell = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      // Row delimiter
      if (char === '\r' && i + 1 < len && csvText[i + 1] === '\n') {
        i++; // Consume \n in \r\n
      }
      currentRow.push(currentCell);
      currentCell = '';
      if (currentRow.some((cell) => cell.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      // Regular character (or newline within quoted string)
      currentCell += char;
    }
  }

  if (inQuotes) {
    throw new ValidationError(
      `A quoted value that starts on line ${quoteOpenedOnLine} never ends, so the rows after it can't be read safely. Nothing was imported. Export the file again, or add the missing quote on that line.`
    );
  }

  // Flush remaining cell and row
  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    if (currentRow.some((cell) => cell.trim().length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

const SUBSTRING_UNSAFE_CANDIDATES = new Set(['name', 'account', 'entry', 'item name']);

/**
 * Matches a column index against an ordered priority list of candidate header names.
 * Tests exact case-insensitive match first to avoid false positives (e.g. "name" vs "login name").
 */
function getColumnIndex(headers: string[], candidates: string[]): number {
  const cleanHeaders = headers.map((h) =>
    h.replace(/^\uFEFF/, '').toLowerCase().trim().replace(/^["']|["']$/g, '')
  );
  const normalizedHeaders = cleanHeaders.map((h) => h.replace(/[-_]/g, ' ').replace(/\s+/g, ' '));

  // 1. Exact match pass (with separator normalization)
  for (const candidate of candidates) {
    const target = candidate.toLowerCase();
    const targetNorm = target.replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
    const idx = cleanHeaders.findIndex((h, i) => h === target || normalizedHeaders[i] === targetNorm);
    if (idx !== -1) return idx;
  }

  // 2. Whole-word pass, so "name" matches "item name" but never "username"
  for (const candidate of candidates) {
    const targetNorm = candidate.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
    const idx = normalizedHeaders.findIndex((h) => ` ${h} `.includes(` ${targetNorm} `));
    if (idx !== -1) return idx;
  }

  // 3. Contains pass for joined headers like "otpsecret". Short title words are left out.
  for (const candidate of candidates) {
    const target = candidate.toLowerCase();
    if (SUBSTRING_UNSAFE_CANDIDATES.has(target)) continue;
    const targetNorm = target.replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
    const idx = cleanHeaders.findIndex((h, i) => h.includes(target) || normalizedHeaders[i]!.includes(targetNorm));
    if (idx !== -1) return idx;
  }

  return -1;
}

/**
 * Detects the external file format automatically from header, structure, or signature.
 */
export function detectExternalFormat(content: string): ExternalFormat {
  const clean = content.trim();

  // JSON detection
  if (clean.startsWith('{')) {
    if (clean.includes('"items"') && (clean.includes('"folders"') || clean.includes('"encrypted"'))) {
      return 'bitwarden_json';
    }
    if (clean.includes('"AUTHENTICATOR"') || clean.includes('"accounts"')) {
      return 'dashlane_csv'; // Dashlane export bundle
    }
  }

  const firstLine = clean.split(/\r?\n/)[0]?.toLowerCase() ?? '';

  // 1. Bitwarden CSV
  if (firstLine.includes('login_username') || firstLine.includes('folder,favorite,type,name')) {
    return 'bitwarden_csv';
  }

  // 2. LastPass CSV
  if (firstLine.includes('grouping') && firstLine.includes('fav') && firstLine.includes('extra')) {
    return 'lastpass_csv';
  }

  // 3. Dashlane CSV
  if (firstLine.includes('secondary_password') || (firstLine.includes('company') && firstLine.includes('login'))) {
    return 'dashlane_csv';
  }

  // 4. KeePass CSV
  if (firstLine.includes('group,title') || (firstLine.includes('account') && firstLine.includes('login name'))) {
    return 'keepass_csv';
  }

  // 5. Firefox CSV
  if (firstLine.includes('httprealm') || firstLine.includes('formactionorigin')) {
    return 'firefox_csv';
  }

  // 6. Safari / Apple Passwords CSV
  if (firstLine.includes('otpauth') || (firstLine.includes('title,url,username,password') && firstLine.includes('notes'))) {
    return 'safari_csv';
  }

  // 7. 1Password CSV
  if (firstLine.includes('title,website,username,password') || firstLine.includes('1password')) {
    return '1password_csv';
  }

  // 8. Proton Pass CSV
  if (firstLine.includes('name,url,username,password,note,totp')) {
    return 'proton_csv';
  }

  // 9. RoboForm CSV
  if (firstLine.includes('pwd') && firstLine.includes('login')) {
    return 'roboform_csv';
  }

  // 10. Enpass CSV
  if (firstLine.includes('enpass') || firstLine.includes('field 1')) {
    return 'enpass_csv';
  }

  // 11. Chrome / Generic Browser CSV
  if (
    (firstLine.includes('url') || firstLine.includes('website')) &&
    (firstLine.includes('username') || firstLine.includes('user') || firstLine.includes('login') || firstLine.includes('email') || firstLine.includes('mail')) &&
    (firstLine.includes('password') || firstLine.includes('pwd'))
  ) {
    return 'browser_csv';
  }

  return 'generic_csv';
}

/**
 * Imports and normalizes external credentials from all major password managers:
 * Bitwarden (JSON/CSV), 1Password, LastPass, Dashlane, KeePass, Chrome, Firefox, Safari, Proton Pass, RoboForm, Enpass.
 */
export function importExternalPasswordFile(
  content: string,
  forcedFormat?: ExternalFormat
): {
  items: VaultItemEnvelope[];
  folders: VaultFolder[];
  formatDetected: ExternalFormat;
} {
  const detected = detectExternalFormat(content);
  const format = forcedFormat && forcedFormat !== 'unknown' ? forcedFormat : detected;

  if (format === 'unknown') {
    throw new ValidationError(
      'Unable to detect password file format. Supported formats: Bitwarden (JSON/CSV), 1Password, LastPass, Dashlane, KeePass, Chrome, Firefox, Safari, and Proton Pass.'
    );
  }

  const items: VaultItemEnvelope[] = [];
  const folders: VaultFolder[] = [];
  const now = new Date().toISOString();

  if (format === 'bitwarden_json') {
    try {
      const data = JSON.parse(content);
      if (data.encrypted === true) {
        throw new ValidationError(
          'This Bitwarden file is encrypted. In Bitwarden, export again and pick ".json", not ".json (Encrypted)".'
        );
      }
      if (Array.isArray(data.folders)) {
        for (const f of data.folders) {
          folders.push({
            id: f.id || generateSecureId('f'),
            name: f.name || 'Unnamed Folder',
            createdAt: now,
          });
        }
      }

      if (Array.isArray(data.items)) {
        for (const it of data.items) {
          const type =
            it.type === 2 || it.type === 4 ? 'secure_note' : it.type === 3 ? 'credit_card' : 'login';
          const payload: Record<string, unknown> = {};

          if (type === 'login' && it.login) {
            payload.username = it.login.username || '';
            payload.password = it.login.password || '';
            const uris: string[] = Array.isArray(it.login.uris)
              ? it.login.uris
                  .map((u: { uri?: unknown } | null) => (typeof u?.uri === 'string' ? u.uri.trim() : ''))
                  .filter(Boolean)
              : [];
            payload.url = uris[0] ?? '';
            payload.urls = uris;
            payload.notes = it.notes || '';
            if (it.login.totp) {
              payload.totp = it.login.totp;
              payload.totpSecret = it.login.totp;
            }
          } else if (type === 'secure_note') {
            const identityLines = Object.entries((it.identity ?? {}) as Record<string, unknown>)
              .filter(([, value]) => typeof value === 'string' && value.length > 0)
              .map(([key, value]) => `${key}: ${String(value)}`);
            payload.content = [...identityLines, it.notes || ''].filter(Boolean).join('\n');
          } else if (type === 'credit_card' && it.card) {
            payload.cardholderName = it.card.cardholderName || '';
            payload.cardNumber = it.card.number || '';
            payload.expiryMonth = it.card.expMonth || '';
            payload.expiryYear = it.card.expYear || '';
            payload.cvv = it.card.code || '';
            payload.notes = it.notes || '';
          }

          const customFields: CustomField[] = Array.isArray(it.fields)
            ? it.fields
                .filter((f: { name?: unknown; value?: unknown }) => f?.name || f?.value)
                .map((f: { name?: unknown; value?: unknown; type?: unknown }) => ({
                  id: generateSecureId('field'),
                  label: String(f.name ?? 'Field'),
                  type: f.type === 1 ? ('secret' as const) : ('text' as const),
                  value: String(f.value ?? ''),
                }))
            : [];

          items.push({
            id: generateSecureId('imported'),
            type,
            title: it.name || 'Untitled Item',
            favorite: Boolean(it.favorite),
            archived: false,
            tags: ['imported', 'bitwarden'],
            folderId: it.folderId || undefined,
            createdAt: now,
            updatedAt: now,
            payload,
            ...(customFields.length > 0 ? { customFields } : {}),
          });
        }
      }
    } catch (err) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError('Failed to parse Bitwarden JSON export', err);
    }
  } else {
    // RFC 4180 CSV Engine for all CSV-based password managers
    let rows = parseCsvRows(content);
    if (rows.length <= 1) {
      throw new ValidationError('CSV file has no data rows');
    }

    const headers = rows[0]!;
    const isAegisCsv = isAegisVaultCsvHeader(headers);
    if (isAegisCsv) {
      rows = rows.map((row) => row.map(unescapeAegisCsvCell));
    }

    // Exhaustive candidate lists covering Bitwarden, 1Password, LastPass, Dashlane, KeePass, Safari, Chrome, Firefox, Proton, RoboForm
    const titleIdx = getColumnIndex(headers, ['title', 'name', 'account', 'entry', 'service', 'item name']);
    const userIdx = getColumnIndex(headers, [
      'login_username',
      'username',
      'login name',
      'user name',
      'login',
      'user id',
      'userid',
      'client id',
      'account name',
      'user',
    ]);
    const emailIdx = getColumnIndex(headers, [
      'email id',
      'email_id',
      'email-id',
      'emailid',
      'email address',
      'email_address',
      'e-mail id',
      'e-mail',
      'e-mail address',
      'email',
      'user email',
      'user_email',
      'login email',
      'login_email',
      'mail',
      'account email',
      'account_email',
    ]);
    const passIdx = getColumnIndex(headers, ['login_password', 'password', 'pwd', 'pass', 'code']);
    const urlIdx = getColumnIndex(headers, [
      'login_uri',
      'website',
      'web site',
      'url',
      'login url',
      'link',
      'address',
      'hostname',
    ]);
    const notesIdx = getColumnIndex(headers, ['notes', 'note', 'comments', 'comment', 'extra', 'description']);
    const totpIdx = getColumnIndex(headers, [
      'login_totp',
      'totp',
      'otp',
      'otpauth',
      'one-time password',
      '2fa',
      'auth',
      'secret key',
    ]);
    const folderIdx = getColumnIndex(headers, ['folder', 'group', 'grouping', 'category']);
    const favIdx = getColumnIndex(headers, ['favorite', 'fav']);

    // Map discovered folders
    const folderMap = new Map<string, string>();

    const aegisTypeIdx = isAegisCsv ? headers.findIndex((h) => h.trim().toLowerCase() === 'type') : -1;
    const loginLikeTypes = new Set(['login', 'email', 'application', 'bank_login']);

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) continue;

      // Cards, accounts and IDs in an AegisVault CSV come back as notes that keep every column
      const aegisType = aegisTypeIdx !== -1 ? (row[aegisTypeIdx] ?? '').trim() : '';
      if (aegisType && !loginLikeTypes.has(aegisType)) {
        items.push({
          id: generateSecureId('csv'),
          type: 'secure_note',
          title: (row[0] ?? '').trim() || 'Imported record',
          favorite: false,
          archived: false,
          tags: ['imported', 'aegisvault', aegisType],
          createdAt: now,
          updatedAt: now,
          payload: {
            content: headers
              .map((h, c) => [h.replace(/^\uFEFF/, '').trim(), row[c] ?? ''] as const)
              .filter(([, value]) => value !== '')
              .map(([label, value]) => `${label}: ${value}`)
              .join('\n'),
          },
        });
        continue;
      }

      const rawTitle = titleIdx !== -1 ? (row[titleIdx] ?? '').trim() : '';
      const rawUserCandidate = userIdx !== -1 ? (row[userIdx] ?? '').trim() : '';
      const rawEmailCandidate = emailIdx !== -1 ? (row[emailIdx] ?? '').trim() : '';

      // Fallback: If rawUserCandidate is empty, check rawEmailCandidate
      let finalUser = rawUserCandidate || rawEmailCandidate;

      // Deep fallback: If still empty, scan row cells for any email-like string
      if (!finalUser) {
        for (let c = 0; c < row.length; c++) {
          if (c === passIdx || c === urlIdx || c === totpIdx) continue;
          const cellVal = (row[c] ?? '').trim();
          if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cellVal)) {
            finalUser = cellVal;
            break;
          }
        }
      }

      // Preserve exact password string (do NOT trim whitespace from passwords)
      const rawPass = passIdx !== -1 ? (row[passIdx] ?? '') : '';
      const rawUrl = urlIdx !== -1 ? (row[urlIdx] ?? '').trim() : '';
      const rawNotes = notesIdx !== -1 ? (row[notesIdx] ?? '').trim() : '';
      const rawTotp = totpIdx !== -1 ? (row[totpIdx] ?? '').trim() : '';
      const rawFolder = folderIdx !== -1 ? (row[folderIdx] ?? '').trim() : '';
      const rawFav = favIdx !== -1 ? (row[favIdx] ?? '').trim() : '';

      const rowUrls = isAegisCsv ? rawUrl.split(' ; ').map((u) => u.trim()).filter(Boolean) : rawUrl ? [rawUrl] : [];

      // Skip completely empty rows
      if (!rawTitle && !finalUser && !rawPass && !rawUrl) continue;

      // Extract title fallback
      const title = rawTitle || (rawUrl ? rawUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '') || 'Imported Account';

      // Folder association
      let folderId: string | undefined = undefined;
      if (rawFolder) {
        if (!folderMap.has(rawFolder)) {
          const newFolderId = generateSecureId('f');
          folders.push({
            id: newFolderId,
            name: rawFolder,
            createdAt: now,
          });
          folderMap.set(rawFolder, newFolderId);
        }
        folderId = folderMap.get(rawFolder);
      }

      const isFavorite = rawFav === '1' || rawFav.toLowerCase() === 'true' || rawFav.toLowerCase() === 'yes';

      const tagSource = format === 'browser_csv' ? 'browser' : format.replace('_csv', '');

      items.push({
        id: generateSecureId('csv'),
        type: 'login',
        title,
        favorite: isFavorite,
        archived: false,
        folderId,
        tags: ['imported', tagSource],
        createdAt: now,
        updatedAt: now,
        payload: {
          username: finalUser,
          ...(rawEmailCandidate && rawEmailCandidate !== finalUser ? { email: rawEmailCandidate } : {}),
          password: rawPass,
          url: rowUrls[0] ?? '',
          urls: rowUrls,
          notes: rawNotes,
          ...(rawTotp ? { totp: rawTotp, totpSecret: rawTotp } : {}),
        },
      });
    }
  }

  return {
    items,
    folders,
    formatDetected: format,
  };
}
