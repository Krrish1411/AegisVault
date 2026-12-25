import * as React from 'react';
import { Upload, FileSpreadsheet, ShieldPlus, CheckCircle2, ArrowLeft } from 'lucide-react';

interface ImportWizardProps {
  hasVault: boolean;
  isUnlocked: boolean;
  onComplete: (message?: string) => void;
  onCancel?: () => void;
}

type WizardMode = 'choose' | 'aegis' | 'external' | 'create';

export function ImportWizard({ hasVault, isUnlocked, onComplete, onCancel }: ImportWizardProps) {
  const [mode, setMode] = React.useState<WizardMode>('choose');
  const [fileName, setFileName] = React.useState('');
  const [fileContent, setFileContent] = React.useState('');
  const [vaultName, setVaultName] = React.useState('My AegisVault');
  const [masterPassword, setMasterPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [mergeMode, setMergeMode] = React.useState<'merge' | 'replace'>(isUnlocked ? 'merge' : 'replace');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [previewInfo, setPreviewInfo] = React.useState<string>('');

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const text = await file.text();
    setFileName(file.name);
    setFileContent(text);
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    setPreviewInfo(`${file.name} (${lines} lines)`);
  };

  const handleImportAegis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileContent) {
      setError('Choose a .aegisvault backup file first.');
      return;
    }
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'IMPORT_BACKUP',
      backupJson: fileContent,
      backupPassword: masterPassword,
    })) as { ok: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not open backup. Check your password.');
      return;
    }
    onComplete('AegisVault backup imported & unlocked.');
  };

  const handleImportExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileContent) {
      setError('Choose a CSV or JSON export file first.');
      return;
    }
    const needsNewPassword = !isUnlocked || mergeMode === 'replace';
    if (needsNewPassword && masterPassword.length < 12) {
      setError('Use a Master Password of at least 12 characters.');
      return;
    }
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'IMPORT_EXTERNAL_FILE',
      fileContent,
      fileName,
      masterPassword,
      mode: isUnlocked ? mergeMode : 'replace',
    })) as { ok: boolean; importedCount?: number; detectedFormat?: string; skippedCount?: number; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Import failed.');
      return;
    }
    onComplete(
      `Imported ${res.importedCount ?? 0} logins (${res.detectedFormat ?? 'auto'}${res.skippedCount ? `, ${res.skippedCount} duplicates skipped` : ''}).`
    );
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (masterPassword.length < 12) {
      setError('Use at least 12 characters for your Master Password.');
      return;
    }
    if (masterPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'CREATE_NEW_VAULT',
      vaultName: vaultName.trim() || 'My AegisVault',
      masterPassword,
    })) as { ok: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not create vault.');
      return;
    }
    onComplete('New offline vault created & unlocked.');
  };

  if (mode === 'choose') {
    return (
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 460 }}>
        {onCancel && (
          <button type="button" className="ext-btn ext-btn-ghost" onClick={onCancel} style={{ alignSelf: 'flex-start', paddingLeft: 4 }}>
            <ArrowLeft size={14} /> Back
          </button>
        )}
        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
          {hasVault ? 'Import or Replace Vault' : 'Set Up Your Offline Vault'}
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
          100% local encryption (Argon2id + XChaCha20-Poly1305). Zero cloud uploads.
        </div>

        <button type="button" className="ext-item-row" style={{ textAlign: 'left' }} onClick={() => setMode('aegis')}>
          <div className="ext-monogram" style={{ background: 'var(--accent-soft)', color: 'var(--accent-hover)', borderColor: 'transparent' }}>
            <Upload size={16} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 12.5 }}>Import .aegisvault Backup</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>From AegisVault Desktop, Android, or Web</div>
          </div>
        </button>

        <button type="button" className="ext-item-row" style={{ textAlign: 'left' }} onClick={() => setMode('external')}>
          <div className="ext-monogram" style={{ background: 'var(--success-soft)', color: 'var(--success)', borderColor: 'transparent' }}>
            <FileSpreadsheet size={16} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 12.5 }}>Import from Another Manager</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Bitwarden, Proton Pass, 1Password, Brave/Chromium, Edge, Firefox CSV</div>
          </div>
        </button>

        <button type="button" className="ext-item-row" style={{ textAlign: 'left' }} onClick={() => setMode('create')}>
          <div className="ext-monogram" style={{ background: 'var(--warning-soft)', color: 'var(--warning)', borderColor: 'transparent' }}>
            <ShieldPlus size={16} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 12.5 }}>Create New Offline Vault</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Start fresh right inside your browser</div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 460 }}>
      <button
        type="button"
        className="ext-btn ext-btn-ghost"
        style={{ alignSelf: 'flex-start', paddingLeft: 4 }}
        onClick={() => {
          setMode('choose');
          setError('');
          setFileContent('');
          setFileName('');
          setPreviewInfo('');
        }}
      >
        <ArrowLeft size={14} /> Back
      </button>

      {error && <div className="ext-alert ext-alert-error">{error}</div>}

      {mode === 'aegis' && (
        <form className="ext-card" onSubmit={(e) => void handleImportAegis(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Import .aegisvault Backup</div>
          <label className="ext-btn" style={{ cursor: 'pointer', width: '100%' }}>
            <Upload size={14} /> {fileName || 'Select .aegisvault file…'}
            <input type="file" accept=".aegisvault,.json" onChange={(e) => void handleFilePick(e)} hidden />
          </label>
          {previewInfo && (
            <div style={{ fontSize: 11.5, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <CheckCircle2 size={13} /> {previewInfo}
            </div>
          )}
          <div>
            <label className="ext-label" htmlFor="imp-aegis-pw">Backup Password</label>
            <input
              id="imp-aegis-pw"
              type="password"
              className="ext-input"
              value={masterPassword}
              onChange={(e) => setMasterPassword(e.target.value)}
              placeholder="Enter backup password…"
            />
          </div>
          <button type="submit" className="ext-btn ext-btn-primary" disabled={loading}>
            {loading ? 'Decrypting…' : 'Import & Unlock'}
          </button>
        </form>
      )}

      {mode === 'external' && (
        <form className="ext-card" onSubmit={(e) => void handleImportExternal(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Import CSV / JSON Export</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            Auto-detects Bitwarden, Proton Pass, 1Password, LastPass, Dashlane, KeePass, Brave/Chromium, Edge, and Firefox exports.
          </div>
          <label className="ext-btn" style={{ cursor: 'pointer', width: '100%' }}>
            <FileSpreadsheet size={14} /> {fileName || 'Choose CSV or JSON file…'}
            <input type="file" accept=".csv,.json,.txt" onChange={(e) => void handleFilePick(e)} hidden />
          </label>
          {previewInfo && (
            <div style={{ fontSize: 11.5, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <CheckCircle2 size={13} /> {previewInfo}
            </div>
          )}
          {isUnlocked && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`ext-pill${mergeMode === 'merge' ? ' active' : ''}`}
                onClick={() => setMergeMode('merge')}
              >
                Merge into current vault
              </button>
              <button
                type="button"
                className={`ext-pill${mergeMode === 'replace' ? ' active' : ''}`}
                onClick={() => setMergeMode('replace')}
              >
                Replace vault
              </button>
            </div>
          )}
          {(!isUnlocked || mergeMode === 'replace') && (
            <div>
              <label className="ext-label" htmlFor="imp-ext-pw">New Master Password (12+ chars)</label>
              <input
                id="imp-ext-pw"
                type="password"
                className="ext-input"
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                placeholder="Protects your new offline vault…"
              />
            </div>
          )}
          <button type="submit" className="ext-btn ext-btn-primary" disabled={loading}>
            {loading ? 'Importing…' : 'Encrypt & Import'}
          </button>
        </form>
      )}

      {mode === 'create' && (
        <form className="ext-card" onSubmit={(e) => void handleCreateVault(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Create New Offline Vault</div>
          <div>
            <label className="ext-label" htmlFor="new-vault-name">Vault Name</label>
            <input
              id="new-vault-name"
              className="ext-input"
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="My AegisVault"
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="new-vault-pw">Master Password (12+ chars)</label>
            <input
              id="new-vault-pw"
              type="password"
              className="ext-input"
              value={masterPassword}
              onChange={(e) => setMasterPassword(e.target.value)}
              placeholder="Create a strong password…"
            />
          </div>
          <div>
            <label className="ext-label" htmlFor="new-vault-pw2">Confirm Password</label>
            <input
              id="new-vault-pw2"
              type="password"
              className="ext-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password…"
            />
          </div>
          <button type="submit" className="ext-btn ext-btn-primary" disabled={loading}>
            {loading ? 'Creating…' : 'Create & Unlock Vault'}
          </button>
        </form>
      )}
    </div>
  );
}
