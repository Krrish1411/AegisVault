import { describe, expect, it } from 'vitest';
import { buildVaultCsv } from './csvExport';
import type { VaultItemEnvelope } from '@/domain/vault/types';

describe('buildVaultCsv', () => {
  it('prefixes output with UTF-8 BOM and escapes commas/quotes', () => {
    const items: VaultItemEnvelope[] = [
      {
        id: '1',
        type: 'login',
        title: 'Acme, "Corp"',
        favorite: true,
        archived: false,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        payload: {
          username: 'alice@example.com',
          password: 's3cr3t,password',
          urls: 'https://acme.test',
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
      {
        id: '2',
        type: 'login',
        title: 'Archived Item',
        favorite: false,
        archived: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        payload: {},
      },
    ];

    const csv = buildVaultCsv(items);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Acme, ""Corp"""');
    expect(csv).toContain('"s3cr3t,password"');
    expect(csv).toContain('JBSWY3DPEHPK3PXP');
    expect(csv).not.toContain('Archived Item');
  });

  it('neutralizes CSV formula injection and formats urls arrays cleanly', () => {
    const items: VaultItemEnvelope[] = [
      {
        id: '3',
        type: 'login',
        title: '=CMD|calc',
        favorite: false,
        archived: false,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        payload: {
          username: '+919876543210',
          password: '@secret-pass',
          urls: ['https://bank.example', 'https://netbanking.example'],
          notes: '-dash-note',
        },
      },
    ];

    const csv = buildVaultCsv(items);
    expect(csv).toContain("'=CMD|calc");
    expect(csv).toContain("'+919876543210");
    expect(csv).toContain("'@secret-pass");
    expect(csv).toContain("'-dash-note");
    expect(csv).toContain('https://bank.example ; https://netbanking.example');
  });
});
