import * as React from 'react';
import { Shield, Lock, Search, Copy, Check, Upload, RefreshCw, Eye, EyeOff, KeyRound, ExternalLink, Settings, Plus, Download } from 'lucide-react';
import type { ExtensionLoginSummary } from '../background';

type LockMode = '5m' | '10m' | 'every_fill';

interface StatusResponse {
  ok: boolean;
  hasVault: boolean;
  isUnlocked: boolean;
  vaultName: string;
  itemCount: number;
  hasPin?: boolean;
  lockMode?: LockMode;
  backupDate?: string | null;
  pendingCount?: number;
}

/** Only http and https addresses are opened, so a saved "javascript:" value can't run. */
function toOpenableUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

const PAGE_SIZE = 25;
const CLIPBOARD_CLEAR_MS = 30_000;

export function App() {
  const params = React.useMemo(() => new URLSearchParams(window.location.search), []);
  const isAutofillMode = params.get('mode') === 'autofill';
  const paramTabId = Number(params.get('tabId') || '0');
  const paramOrigin = params.get('origin') || '';

  const [status, setStatus] = React.useState<StatusResponse | null>(null);
  const [tabOrigin, setTabOrigin] = React.useState<string>('');
  const [matches, setMatches] = React.useState<ExtensionLoginSummary[]>([]);
  const [searchResults, setSearchResults] = React.useState<ExtensionLoginSummary[]>([]);
  const [query, setQuery] = React.useState('');
  const [matchCount, setMatchCount] = React.useState(0);
  const [visibleLimit, setVisibleLimit] = React.useState(PAGE_SIZE);
  const [showRefresh, setShowRefresh] = React.useState(false);
  const [notice, setNotice] = React.useState('');
  const [newLogin, setNewLogin] = React.useState({ title: '', url: '', username: '', password: '' });
  const [movePassword, setMovePassword] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [unlockMethod, setUnlockMethod] = React.useState<'pin' | 'password'>('password');
  const [backupJson, setBackupJson] = React.useState('');
  const [backupPassword, setBackupPassword] = React.useState('');
  const [generatedPassword, setGeneratedPassword] = React.useState('');
  const [tab, setTab] = React.useState<'vault' | 'add' | 'generator'>('vault');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [pinPanelOpen, setPinPanelOpen] = React.useState(false);
  const [newPin, setNewPin] = React.useState('');
  const [pinMessage, setPinMessage] = React.useState('');

  const scheduleClipboardClear = React.useCallback((expectedValue: string) => {
    setTimeout(() => {
      void (async () => {
        try {
          const current = await navigator.clipboard.readText();
          if (current === expectedValue) {
            await navigator.clipboard.writeText('');
          }
        } catch {
          // Ignore clipboard read permission issues on background timers
        }
      })();
    }, CLIPBOARD_CLEAR_MS);
  }, []);

  const loadState = React.useCallback(async () => {
    const s = (await browser.runtime.sendMessage({ type: 'GET_STATUS' })) as StatusResponse;
    setStatus(s);
    if (!s.isUnlocked) {
      setUnlockMethod(s.hasPin ? 'pin' : 'password');
    }

    let origin = paramOrigin;
    if (!origin) {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const urlStr = tabs[0]?.url ?? '';
      try {
        origin = new URL(urlStr).origin;
      } catch {
        origin = '';
      }
    }
    setTabOrigin(origin);

    if (s.isUnlocked) {
      if (origin) {
        const m = (await browser.runtime.sendMessage({ type: 'GET_MATCHES', origin })) as {
          ok: boolean;
          matches?: ExtensionLoginSummary[];
        };
        setMatches(m.matches ?? []);
      }
      if (!isAutofillMode) {
        const sr = (await browser.runtime.sendMessage({
          type: 'SEARCH_LOGINS',
          query: '',
          limit: PAGE_SIZE,
        })) as { ok: boolean; results?: ExtensionLoginSummary[]; matchCount?: number };
        setQuery('');
        setVisibleLimit(PAGE_SIZE);
        setSearchResults(sr.results ?? []);
        setMatchCount(sr.matchCount ?? 0);
      }
    }
  }, [isAutofillMode, paramOrigin]);

  React.useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'UNLOCK',
      masterPassword: password,
    })) as { ok: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Incorrect master password');
      return;
    }
    setPassword('');
    await loadState();
  };

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      setError('Enter your 6-digit PIN');
      return;
    }
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'UNLOCK_WITH_PIN',
      pin,
    })) as { ok: boolean; error?: string; attemptsRemaining?: number; pinWiped?: boolean };
    setLoading(false);
    if (!res.ok) {
      setPin('');
      if (res.pinWiped) {
        setUnlockMethod('password');
      }
      const suffix =
        typeof res.attemptsRemaining === 'number'
          ? ` (${res.attemptsRemaining} left)`
          : '';
      setError(`${res.error ?? 'Incorrect PIN'}${suffix}`);
      await loadState();
      return;
    }
    setPin('');
    await loadState();
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMessage('');
    if (!/^\d{6}$/.test(newPin)) {
      setPinMessage('PIN must be exactly 6 digits.');
      return;
    }
    const res = (await browser.runtime.sendMessage({
      type: 'SET_PIN',
      pin: newPin,
    })) as { ok: boolean; error?: string };
    if (res.ok) {
      setNewPin('');
      setPinMessage('Session PIN saved in RAM.');
      await loadState();
    } else {
      setPinMessage(res.error ?? 'Could not save PIN.');
    }
  };

  const handleClearPin = async () => {
    await browser.runtime.sendMessage({ type: 'CLEAR_PIN' });
    setPinMessage('Session PIN removed.');
    await loadState();
  };

  const handleLockModeChange = async (mode: LockMode) => {
    await browser.runtime.sendMessage({ type: 'SET_PREFS', lockMode: mode });
    await loadState();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBackupJson(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupJson || !backupPassword) {
      setError('Select a .aegisvault file and enter its password');
      return;
    }
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'IMPORT_BACKUP',
      backupJson,
      backupPassword,
    })) as { ok: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to import backup');
      return;
    }
    setBackupJson('');
    setBackupPassword('');
    if (status?.hasVault) setNotice('Vault updated from the backup. Set your PIN again if you use one.');
    setShowRefresh(false);
    await loadState();
  };

  const startAdd = () => {
    setError('');
    setNotice('');
    setNewLogin({
      title: hostLabel.replace(/^www\./, ''),
      url: /^https?:/.test(tabOrigin) ? tabOrigin : '',
      username: '',
      password: '',
    });
    setTab('add');
  };

  const handleAddLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({ type: 'ADD_LOGIN', ...newLogin })) as {
      ok: boolean;
      error?: string;
      locked?: boolean;
    };
    setLoading(false);
    if (!res.ok) {
      if (res.locked) await loadState();
      else setError(res.error ?? "Couldn't save. Try again.");
      return;
    }
    setNewLogin({ title: '', url: '', username: '', password: '' });
    setTab('vault');
    setNotice('Saved in this extension. Move it to the AegisVault app from Settings above.');
    await loadState();
  };

  const handleMoveToApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'EXPORT_BACKUP',
      backupPassword: movePassword,
    })) as { ok: boolean; error?: string; backupJson?: string; count?: number };
    if (!res.ok || !res.backupJson) {
      setError(res.error ?? "Couldn't make the file.");
      return;
    }
    const url = URL.createObjectURL(new Blob([res.backupJson], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `aegisvault-from-extension-${new Date().toISOString().slice(0, 10)}.aegisvault`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMovePassword('');
    setNotice(`Saved a file with ${res.count} new. In the app, import it under Backups with "Merge".`);
  };

  const handleSearch = async (val: string, limit = PAGE_SIZE) => {
    setQuery(val);
    setVisibleLimit(limit);
    const res = (await browser.runtime.sendMessage({ type: 'SEARCH_LOGINS', query: val, limit })) as {
      ok: boolean;
      results?: ExtensionLoginSummary[];
      matchCount?: number;
    };
    setSearchResults(res.results ?? []);
    setMatchCount(res.matchCount ?? 0);
  };

  const openSite = async (item: ExtensionLoginSummary) => {
    const url = toOpenableUrl(item.urls[0]);
    if (!url) return;
    await browser.tabs.create({ url });
    window.close();
  };

  const handleCopy = async (id: string, kind: 'user' | 'pass' | 'totp') => {
    if (kind === 'totp') {
      const res = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id })) as {
        ok: boolean;
        code?: string;
      };
      if (res.ok && res.code) {
        await navigator.clipboard.writeText(res.code);
        scheduleClipboardClear(res.code);
        setCopiedKey(`${id}-totp`);
        setTimeout(() => setCopiedKey(null), 1500);
      }
      return;
    }

    const res = (await browser.runtime.sendMessage({ type: 'GET_CREDENTIALS', id })) as {
      ok: boolean;
      username?: string;
      password?: string;
      error?: string;
      locked?: boolean;
    };
    if (!res.ok) {
      if (res.locked) await loadState();
      else setNotice(res.error ?? "Couldn't copy. Try again.");
      return;
    }
    if (res.ok) {
      const val = kind === 'user' ? res.username : res.password;
      if (val) {
        await navigator.clipboard.writeText(val);
        if (kind === 'pass') scheduleClipboardClear(val);
        setCopiedKey(`${id}-${kind}`);
        setTimeout(() => setCopiedKey(null), 1500);
      }
    }
  };

  const handleAutofillTab = async (id: string) => {
    if (!paramTabId) return;
    await browser.runtime.sendMessage({
      type: 'FILL_TAB_CREDENTIAL',
      tabId: paramTabId,
      id,
    });
    window.close();
  };

  const handleGenerate = async () => {
    const res = (await browser.runtime.sendMessage({ type: 'GENERATE_PASSWORD', length: 20 })) as {
      ok: boolean;
      password?: string;
    };
    if (res.ok && res.password) {
      setGeneratedPassword(res.password);
    }
  };

  const handleLock = async () => {
    await browser.runtime.sendMessage({ type: 'LOCK' });
    await loadState();
  };

  const hostLabel = React.useMemo(() => {
    try {
      return new URL(tabOrigin).hostname;
    } catch {
      return tabOrigin.replace(/^https?:\/\//, '');
    }
  }, [tabOrigin]);

  const renderImportForm = (replacing: boolean) => (
    <form onSubmit={handleImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
        {replacing
          ? 'In the AegisVault app, export a new backup, then choose it here. It replaces the logins in this extension, and its password unlocks the extension from then on.'
          : 'Export a backup in the AegisVault app, then choose it here. Its password unlocks this extension.'}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', fontSize: 12, cursor: 'pointer' }}>
        <Upload size={14} color="var(--accent)" aria-hidden="true" />
        <span>{backupJson ? 'Backup file loaded' : 'Choose .aegisvault file…'}</span>
        <input type="file" accept=".aegisvault,.json" onChange={handleImportFile} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
      </label>
      <input
        type="password"
        value={backupPassword}
        onChange={(e) => setBackupPassword(e.target.value)}
        aria-label="Backup password"
        placeholder="Backup password…"
        style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 10px', fontSize: 13 }}
      />
      {error && <div role="alert" style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}
      <button
        type="submit"
        disabled={loading}
        style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 13, cursor: 'pointer' }}
      >
        {loading ? 'Opening…' : replacing ? 'Update logins' : 'Import and unlock'}
      </button>
    </form>
  );

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Milled-glass Header */}
      <div
        className="milled-glass"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderRadius: 12,
          padding: '10px 12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 30, height: 30, borderRadius: 9, background: 'rgba(14,165,233,0.14)', border: '1px solid rgba(56,189,248,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-hover)' }}>
            <Shield size={16} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: '-0.01em' }}>{status?.vaultName ?? 'AegisVault'}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--success)', fontWeight: 500 }}>
              <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
              Private / Offline
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {!isAutofillMode && (
            <button
              type="button"
              onClick={() => {
                void browser.tabs.create({ url: browser.runtime.getURL('/vault.html') });
              }}
              aria-label="Open Full Vault in New Tab"
              title="Open Full Vault in New Tab"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--bg)', color: 'var(--accent-hover)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 9px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
            >
              <span>Full Tab</span>
            </button>
          )}
          {status?.isUnlocked && !isAutofillMode && (
            <button
              type="button"
              onClick={() => {
                setTab('vault');
                setPinPanelOpen((open) => !open);
              }}
              aria-label="Extension settings"
              aria-expanded={pinPanelOpen}
              title="Extension settings"
              style={{ display: 'inline-flex', alignItems: 'center', background: 'var(--bg)', color: 'var(--accent-hover)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', cursor: 'pointer' }}
            >
              <Settings size={13} aria-hidden="true" />
            </button>
          )}
          {status?.isUnlocked && (
            <button
              type="button"
              onClick={handleLock}
              aria-label="Lock vault"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'var(--bg)', color: 'var(--muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
            >
              <Lock size={12} />
              <span>Lock</span>
            </button>
          )}
        </div>
      </div>

      {!status ? (
        <div style={{ color: 'var(--muted)', fontSize: 12, textAlign: 'center', padding: 24 }}>Loading…</div>
      ) : !status.hasVault ? (
        renderImportForm(false)
      ) : !status.isUnlocked ? (
        unlockMethod === 'pin' && status.hasPin ? (
          <form onSubmit={handlePinUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              Enter your 6-digit Session PIN{hostLabel ? ` for ${hostLabel}` : ''}.
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              autoFocus
              className="mono"
              style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', fontSize: 18, letterSpacing: '0.35em', textAlign: 'center' }}
            />
            {error && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}
            <button
              type="submit"
              disabled={loading || pin.length !== 6}
              style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 13, cursor: 'pointer' }}
            >
              {loading ? 'Verifying PIN…' : 'Unlock with PIN'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setUnlockMethod('password');
              }}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent-hover)', fontSize: 12, cursor: 'pointer', textAlign: 'center', padding: 4 }}
            >
              Use Master Password
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              Enter your Master Password to decrypt your local vault in memory.
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Master Password…"
              autoFocus
              style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 10px', fontSize: 13 }}
            />
            {error && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}
            <button
              type="submit"
              disabled={loading}
              style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 13, cursor: 'pointer' }}
            >
              {loading ? 'Deriving Key…' : 'Unlock Vault'}
            </button>
            {status.hasPin && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setUnlockMethod('pin');
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--accent-hover)', fontSize: 12, cursor: 'pointer', textAlign: 'center', padding: 4 }}
              >
                Use 6-Digit PIN
              </button>
            )}
          </form>
        )
      ) : isAutofillMode ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--accent)', fontWeight: 700 }}>
            Filling for {hostLabel || 'this site'}
          </div>
          {matches.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--muted)', padding: 16, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 }}>
              No matching logins for this origin.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 340, overflowY: 'auto' }}>
              {matches.map((m) => (
                <LoginRow
                  key={m.id}
                  item={m}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  autofillMode
                  onAutofill={() => void handleAutofillTab(m.id)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            <button
              type="button"
              onClick={() => setTab('vault')}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', background: tab === 'vault' ? 'rgba(14,165,233,0.15)' : 'var(--surface)', color: tab === 'vault' ? 'var(--accent)' : 'var(--muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Logins ({status.itemCount})
            </button>
            <button
              type="button"
              onClick={startAdd}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', background: tab === 'add' ? 'rgba(14,165,233,0.15)' : 'var(--surface)', color: tab === 'add' ? 'var(--accent)' : 'var(--muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
            >
              <Plus size={12} aria-hidden="true" />
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('generator');
                if (!generatedPassword) void handleGenerate();
              }}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', background: tab === 'generator' ? 'rgba(14,165,233,0.15)' : 'var(--surface)', color: tab === 'generator' ? 'var(--accent)' : 'var(--muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Generator
            </button>
          </div>

          {tab === 'vault' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px' }}>
                <Search size={14} color="var(--muted)" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => void handleSearch(e.target.value)}
                  placeholder="Search logins…"
                  style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--ink)', fontSize: 12, width: '100%' }}
                />
              </div>

              {notice && (
                <div role="status" style={{ fontSize: 12, color: 'var(--accent-hover)', lineHeight: 1.4 }}>{notice}</div>
              )}

              {!query && matches.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--accent)', fontWeight: 700 }}>
                    Matches for {hostLabel}
                  </div>
                  {matches.map((m) => (
                    <LoginRow key={m.id} item={m} copiedKey={copiedKey} onCopy={handleCopy} onOpen={() => void openSite(m)} />
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--muted)', fontWeight: 700 }}>
                  {query ? 'Search Results' : 'All Logins'}
                </div>
                {searchResults.map((item) => (
                  <LoginRow key={item.id} item={item} copiedKey={copiedKey} onCopy={handleCopy} onOpen={() => void openSite(item)} />
                ))}
                {matchCount > searchResults.length && (
                  <button
                    type="button"
                    onClick={() => void handleSearch(query, visibleLimit + PAGE_SIZE)}
                    style={{ background: 'var(--surface)', color: 'var(--accent-hover)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Showing {searchResults.length} of {matchCount}. Show more
                  </button>
                )}
              </div>

              {/* Quick Autofill PIN & Security Panel */}
              <div className="milled-glass" style={{ borderRadius: 10, padding: '8px 10px' }}>
                <button
                  type="button"
                  onClick={() => setPinPanelOpen((v) => !v)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent', border: 'none', color: 'var(--ink)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <KeyRound size={13} color="var(--accent-hover)" />
                    Autofill PIN & Security
                  </span>
                  <span style={{ fontSize: 10, color: status.hasPin ? 'var(--success)' : 'var(--muted)' }}>
                    {status.hasPin ? 'PIN Active' : 'Setup'}
                  </span>
                </button>
                {pinPanelOpen && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.4 }}>
                      Stored in RAM only; auto-clears on browser close or 5 wrong tries.
                    </div>
                    <form onSubmit={handleSetPin} style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit PIN"
                        className="mono"
                        style={{ flex: 1, minWidth: 0, background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
                      />
                      <button
                        type="submit"
                        style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, cursor: 'pointer' }}
                      >
                        {status.hasPin ? 'Change' : 'Set'}
                      </button>
                      {status.hasPin && (
                        <button
                          type="button"
                          onClick={() => void handleClearPin()}
                          style={{ background: 'var(--bg)', color: 'var(--danger)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 11, cursor: 'pointer' }}
                        >
                          Remove
                        </button>
                      )}
                    </form>
                    {pinMessage && <div style={{ fontSize: 11, color: 'var(--accent-hover)' }}>{pinMessage}</div>}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                        Logins from {status.backupDate ? new Date(status.backupDate).toLocaleDateString() : 'your last backup'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setShowRefresh((open) => !open);
                        }}
                        aria-expanded={showRefresh}
                        style={{ background: 'var(--bg)', color: 'var(--accent-hover)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                      >
                        {showRefresh ? 'Close' : 'Update from a new backup'}
                      </button>
                    </div>
                    {showRefresh && renderImportForm(true)}
                    {(status.pendingCount ?? 0) > 0 && (
                      <form onSubmit={handleMoveToApp} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 11, color: 'var(--ink)', lineHeight: 1.4 }}>
                          {status.pendingCount} added here {status.pendingCount === 1 ? "isn't" : "aren't"} in the app yet.
                          Choose a password for the file.
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="password"
                            value={movePassword}
                            onChange={(e) => setMovePassword(e.target.value)}
                            aria-label="Password for the file"
                            placeholder="12 characters or more"
                            autoComplete="new-password"
                            style={{ flex: 1, minWidth: 0, background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
                          />
                          <button
                            type="submit"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, cursor: 'pointer' }}
                          >
                            <Download size={12} aria-hidden="true" />
                            Save file
                          </button>
                        </div>
                        {error && !showRefresh && <div role="alert" style={{ color: 'var(--danger)', fontSize: 11 }}>{error}</div>}
                      </form>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>Auto-Lock</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(['5m', '10m', 'every_fill'] as LockMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => void handleLockModeChange(mode)}
                            style={{
                              padding: '3px 7px',
                              borderRadius: 5,
                              border: '1px solid var(--border)',
                              background: (status.lockMode ?? '5m') === mode ? 'rgba(14,165,233,0.18)' : 'var(--bg)',
                              color: (status.lockMode ?? '5m') === mode ? 'var(--accent-hover)' : 'var(--muted)',
                              fontSize: 10,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {mode === '5m' ? '5 min' : mode === '10m' ? '10 min' : 'Every Fill'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : tab === 'add' ? (
            <form onSubmit={handleAddLogin} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(
                [
                  ['title', 'Name', 'text', 'off'],
                  ['url', 'Web address', 'url', 'off'],
                  ['username', 'Username or email', 'text', 'off'],
                  ['password', 'Password', 'password', 'new-password'],
                ] as const
              ).map(([field, label, type, autoComplete]) => (
                <label key={field} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: 'var(--muted)' }}>
                  {label}
                  <input
                    type={type}
                    value={newLogin[field]}
                    onChange={(e) => {
                      const { value } = e.target;
                      setNewLogin((prev) => ({ ...prev, [field]: value }));
                    }}
                    autoComplete={autoComplete}
                    spellCheck={false}
                    style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={async () => {
                  const res = (await browser.runtime.sendMessage({ type: 'GENERATE_PASSWORD', length: 20 })) as {
                    ok: boolean;
                    password?: string;
                  };
                  if (res.password) setNewLogin((prev) => ({ ...prev, password: res.password ?? '' }));
                }}
                style={{ alignSelf: 'flex-start', background: 'transparent', border: 'none', color: 'var(--accent-hover)', fontSize: 12, cursor: 'pointer', padding: 4 }}
              >
                Make a strong password
              </button>
              {error && <div role="alert" style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}
              <button
                type="submit"
                disabled={loading}
                style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 13, cursor: 'pointer' }}
              >
                {loading ? 'Saving…' : 'Save login'}
              </button>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>CSPRNG 20-Character Password</div>
              <div className="mono" style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 10, fontSize: 13, wordBreak: 'break-all' }}>
                {generatedPassword}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px', fontSize: 12, cursor: 'pointer' }}
                >
                  <RefreshCw size={13} />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(generatedPassword);
                    scheduleClipboardClear(generatedPassword);
                    setCopiedKey('gen');
                    setTimeout(() => setCopiedKey(null), 1500);
                  }}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '8px', fontSize: 12, cursor: 'pointer' }}
                >
                  {copiedKey === 'gen' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'gen' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function getMonogramTone(title: string): { bg: string; fg: string; border: string } {
  const tones = [
    { bg: 'rgba(14,165,233,0.14)', fg: '#38bdf8', border: 'rgba(56,189,248,0.28)' },
    { bg: 'rgba(34,197,94,0.12)', fg: '#4ade80', border: 'rgba(74,222,128,0.25)' },
    { bg: 'rgba(99,102,241,0.14)', fg: '#818cf8', border: 'rgba(129,140,248,0.28)' },
    { bg: 'rgba(245,158,11,0.12)', fg: '#fbbf24', border: 'rgba(251,191,36,0.25)' },
  ];
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return tones[hash % tones.length];
}

function LoginRow({
  item,
  copiedKey,
  onCopy,
  autofillMode,
  onAutofill,
  onOpen,
}: {
  item: ExtensionLoginSummary;
  copiedKey: string | null;
  onCopy: (id: string, kind: 'user' | 'pass' | 'totp') => Promise<void>;
  autofillMode?: boolean;
  onAutofill?: () => void;
  onOpen?: () => void;
}) {
  const letter = (item.title.trim()[0] || '?').toUpperCase();
  const tone = getMonogramTone(item.title);
  const [liveTotp, setLiveTotp] = React.useState<{ code: string; secondsRemaining: number } | null>(null);
  const [peekedPassword, setPeekedPassword] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!item.hasTotp) return;
    let active = true;
    const fetchTotp = async () => {
      try {
        const res = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id: item.id })) as {
          ok: boolean;
          code?: string;
          secondsRemaining?: number;
        };
        if (active && res?.ok && res.code) {
          setLiveTotp({
            code: res.code,
            secondsRemaining: res.secondsRemaining ?? 30,
          });
        }
      } catch {
        // Ignore transient popup close errors
      }
    };
    void fetchTotp();
    const timer = setInterval(() => void fetchTotp(), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [item.id, item.hasTotp]);

  const handleTogglePeek = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (peekedPassword !== null) {
      setPeekedPassword(null);
      return;
    }
    const res = (await browser.runtime.sendMessage({ type: 'GET_CREDENTIALS', id: item.id })) as {
      ok: boolean;
      password?: string;
    };
    if (res.ok && res.password) {
      setPeekedPassword(res.password);
    }
  };

  return (
    <div
      className="milled-glass"
      style={{ display: 'flex', flexDirection: 'column', gap: 6, borderRadius: 10, padding: '9px 10px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div
          onClick={autofillMode ? onAutofill : undefined}
          role={autofillMode ? 'button' : undefined}
          tabIndex={autofillMode ? 0 : undefined}
          onKeyDown={
            autofillMode
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onAutofill?.();
                  }
                }
              : undefined
          }
          style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1, cursor: autofillMode ? 'pointer' : 'default' }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              flexShrink: 0,
              background: tone.bg,
              color: tone.fg,
              border: `1px solid ${tone.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {letter}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--ink)' }}>
              {item.title}
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.username || 'No username'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {autofillMode ? (
            <button
              type="button"
              onClick={handleTogglePeek}
              title={peekedPassword !== null ? 'Hide password' : 'Peek password'}
              aria-label={peekedPassword !== null ? `Hide password for ${item.title}` : `Peek password for ${item.title}`}
              style={{ background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 6px', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
            >
              {peekedPassword !== null ? <EyeOff size={13} /> : <Eye size={13} />}
            </button>
          ) : (
            <>
              {onOpen && toOpenableUrl(item.urls[0]) && (
                <button
                  type="button"
                  onClick={onOpen}
                  title="Open the site"
                  aria-label={`Open the site for ${item.title}`}
                  style={{ background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 6px', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
                >
                  <ExternalLink size={13} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void onCopy(item.id, 'user')}
                title="Copy username"
                aria-label={`Copy username for ${item.title}`}
                style={{ background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 7px', fontSize: 11, fontWeight: 500, cursor: 'pointer' }}
              >
                {copiedKey === `${item.id}-user` ? '✓' : 'User'}
              </button>
              <button
                type="button"
                onClick={() => void onCopy(item.id, 'pass')}
                title="Copy password"
                aria-label={`Copy password for ${item.title}`}
                style={{ background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 7px', fontSize: 11, fontWeight: 500, cursor: 'pointer' }}
              >
                {copiedKey === `${item.id}-pass` ? '✓' : 'Pass'}
              </button>
            </>
          )}
          {item.hasTotp && (
            <button
              type="button"
              onClick={() => void onCopy(item.id, 'totp')}
              title="Copy live 2FA code"
              aria-label={`Copy 2FA code for ${item.title}`}
              className="tabular-nums"
              style={{
                background:
                  liveTotp && liveTotp.secondsRemaining <= 5
                    ? 'rgba(244,63,94,0.16)'
                    : liveTotp && liveTotp.secondsRemaining <= 10
                      ? 'rgba(245,158,11,0.16)'
                      : 'rgba(14,165,233,0.14)',
                color:
                  liveTotp && liveTotp.secondsRemaining <= 5
                    ? '#fb7185'
                    : liveTotp && liveTotp.secondsRemaining <= 10
                      ? '#fbbf24'
                      : 'var(--accent-hover)',
                border:
                  liveTotp && liveTotp.secondsRemaining <= 5
                    ? '1px solid rgba(244,63,94,0.35)'
                    : liveTotp && liveTotp.secondsRemaining <= 10
                      ? '1px solid rgba(245,158,11,0.35)'
                      : '1px solid rgba(56,189,248,0.28)',
                borderRadius: 6,
                padding: '5px 7px',
                fontSize: 11,
                fontWeight: 600,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              {copiedKey === `${item.id}-totp` ? (
                '✓'
              ) : liveTotp ? (
                <>
                  <span>{liveTotp.code.slice(0, 3)} {liveTotp.code.slice(3)}</span>
                  <span style={{ opacity: 0.75, fontSize: 10 }}>{liveTotp.secondsRemaining}s</span>
                </>
              ) : (
                '2FA'
              )}
            </button>
          )}
        </div>
      </div>
      {peekedPassword !== null && (
        <div className="mono" style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', fontSize: 11, wordBreak: 'break-all', color: 'var(--ink)' }}>
          {peekedPassword}
        </div>
      )}
    </div>
  );
}
