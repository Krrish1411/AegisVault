import { describe, expect, it } from 'vitest';
import { importExternalPasswordFile, parseCsvRows } from './externalImporters';
import { buildVaultCsv } from '@/security/export/csvExport';
import type { VaultItemEnvelope } from '@/domain/vault/types';

const chrome = (password: string) =>
  `name,url,username,password,note\r\nA,https://a.example/,user,${password},\r\n`;
const passwordOf = (csv: string) =>
  (importExternalPasswordFile(csv).items[0]!.payload as { password: string }).password;

describe('CSV import safety', () => {
  it.each(["'=real", "'+real", "'-real", "'@real", '=x', '-x', "'plain"])(
    'keeps %s unchanged from a Chrome file',
    (value) => {
      expect(passwordOf(chrome(value))).toBe(value);
    }
  );

  it.each(["'=real", '=x', '+x', '-x', '@x', "'plain", "''two", '\t=tab'])(
    'returns %s unchanged after an AegisVault export and import',
    (value) => {
      const item: VaultItemEnvelope = {
        id: '1',
        type: 'login',
        title: 'A',
        favorite: false,
        archived: false,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        payload: { username: 'user', password: value, urls: ['https://a.example/'] },
      };
      expect(passwordOf(buildVaultCsv([item]))).toBe(value);
    }
  );

  it('refuses a file with a quote that never ends and names the line', () => {
    const broken = 'name,url,username,password\nA,https://a.example/,u1,"p1\nB,https://b.example/,u2,p2\n';
    expect(() => parseCsvRows(broken)).toThrow('line 2');
  });

  it('names Firefox logins after the site, not the username', () => {
    const csv =
      '"url","username","password","httpRealm","formActionOrigin","guid","timeCreated"\n' +
      '"https://site.example","me@example.com","pw","","https://site.example","{1}","1"\n';
    const { items } = importExternalPasswordFile(csv);
    expect(items[0]!.title).toBe('site.example');
  });
});
