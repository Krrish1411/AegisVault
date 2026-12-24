import { describe, expect, it } from 'vitest';
import { prepareImport } from './importMerge';
import { importExternalPasswordFile } from './externalImporters';

const bitwarden = JSON.stringify({
  encrypted: false,
  folders: [{ id: 'bw-1', name: 'Work' }, { id: 'bw-2', name: 'Unused' }],
  items: [
    {
      type: 1,
      name: 'Mail',
      folderId: 'bw-1',
      notes: 'backup codes in the drawer',
      fields: [{ name: 'PIN hint', value: 'blue', type: 0 }],
      login: {
        username: 'me',
        password: 'pw',
        uris: [{ uri: 'https://mail.example' }, { uri: 'https://login.mail.example' }],
      },
    },
    { type: 4, name: 'My ID', identity: { firstName: 'Asha', lastName: 'Rao', city: 'Pune' } },
  ],
});

describe('Bitwarden JSON import', () => {
  it('keeps every address, the notes and the custom fields', () => {
    const { items } = importExternalPasswordFile(bitwarden);
    const payload = items[0]!.payload as { urls: string[]; notes: string };
    expect(payload.urls).toEqual(['https://mail.example', 'https://login.mail.example']);
    expect(payload.notes).toBe('backup codes in the drawer');
    expect(items[0]!.customFields![0]!.label).toBe('PIN hint');
  });

  it('keeps an identity as a note instead of an empty login', () => {
    const { items } = importExternalPasswordFile(bitwarden);
    expect(items[1]!.type).toBe('secure_note');
    expect((items[1]!.payload as { content: string }).content).toContain('firstName: Asha');
  });

  it('refuses an encrypted Bitwarden file', () => {
    expect(() =>
      importExternalPasswordFile(JSON.stringify({ encrypted: true, folders: [], items: [] }))
    ).toThrow('encrypted');
  });
});

describe('prepareImport', () => {
  const parsed = importExternalPasswordFile(bitwarden);

  it('saves used folders and links the items to them', () => {
    const result = prepareImport([], [], parsed, true);
    expect(result.newFolders.map((f) => f.name)).toEqual(['Work']);
    expect(result.items[0]!.folderId).toBe(result.newFolders[0]!.id);
  });

  it('reuses a folder with the same name', () => {
    const existing = [{ id: 'f-old', name: 'work', createdAt: '2026-01-01T00:00:00Z' }];
    const result = prepareImport([], existing, parsed, true);
    expect(result.newFolders).toHaveLength(0);
    expect(result.items[0]!.folderId).toBe('f-old');
  });

  it('skips exact copies, but keeps the same login with another password', () => {
    const again = importExternalPasswordFile(bitwarden);
    expect(prepareImport(parsed.items, [], again, true).items).toHaveLength(0);
    expect(prepareImport(parsed.items, [], again, true).duplicateCount).toBe(2);
    expect(prepareImport(parsed.items, [], again, false).items).toHaveLength(2);
    const changed = importExternalPasswordFile(bitwarden.replace('"pw"', '"pw2"'));
    expect(prepareImport(parsed.items, [], changed, true).items).toHaveLength(1);
  });
});
