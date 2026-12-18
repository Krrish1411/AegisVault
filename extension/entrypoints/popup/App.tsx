import * as React from 'react';
import { Shield, Lock, Search, Copy, Check, Upload, RefreshCw } from 'lucide-react';
import type { ExtensionLoginSummary } from '../background';

interface StatusResponse {
  ok: boolean;
  hasVault: boolean;
  isUnlocked: boolean;
  vaultName: string;
  itemCount: number;
}

export function App() {
  const [status, setStatus] = React.useState<StatusResponse | null>(null);
  const [tabOrigin, setTabOrigin] = React.useState<string>('');
  const [matches, setMatches] = React.useState<ExtensionLoginSummary[]>([]);
  const [searchResults, setSearchResults] = React.useState<ExtensionLoginSummary[]>([]);
  const [query, setQuery] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [backupJson, setBackupJson] = React.useState('');
  const [backupPassword, setBackupPassword] = React.useState('');
  const [generatedPassword, setGeneratedPassword] = React.useState('');
  const [tab, setTab] = React.useState<'vault' | 'generator'>('vault');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const loadState = React.useCallback(async () => {
    const s = (await browser.runtime.sendMessage({ type: 'GET_STATUS' })) as StatusResponse;
    setStatus(s);

    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const urlStr = tabs[0]?.url ?? '';
    let origin = '';
    try {
      origin = new URL(urlStr).origin;
    } catch {
      origin = '';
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
      const sr = (await browser.runtime.sendMessage({ type: 'SEARCH_LOGINS', query: '' })) as {
        ok: boolean;
        results?: ExtensionLoginSummary[];
      };
      setSearchResults(sr.results ?? []);
    }
  }, []);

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
    await loadState();
  };

  const handleSearch = async (val: string) => {
    setQuery(val);
    const res = (await browser.runtime.sendMessage({ type: 'SEARCH_LOGINS', query: val })) as {
      ok: boolean;
      results?: ExtensionLoginSummary[];
    };
    setSearchResults(res.results ?? []);
  };

  const handleCopy = async (id: string, kind: 'user' | 'pass' | 'totp') => {
    if (kind === 'totp') {
      const res = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id })) as {
        ok: boolean;
        code?: string;
      };
      if (res.ok && res.code) {
        await navigator.clipboard.writeText(res.code);
        setCopiedKey(`${id}-totp`);
        setTimeout(() => setCopiedKey(null), 1500);
      }
      return;
    }

    const res = (await browser.runtime.sendMessage({ type: 'GET_CREDENTIALS', id })) as {
      ok: boolean;
      username?: string;
      password?: string;
    };
    if (res.ok) {
      const val = kind === 'user' ? res.username : res.password;
      if (val) {
        await navigator.clipboard.writeText(val);
        setCopiedKey(`${id}-${kind}`);
        setTimeout(() => setCopiedKey(null), 1500);
      }
    }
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
        <form onSubmit={handleImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
            Import your encrypted <code className="mono">.aegisvault</code> backup to unlock offline autofill in this browser.
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', fontSize: 12, cursor: 'pointer' }}>
            <Upload size={14} color="var(--accent)" />
            <span>{backupJson ? 'Backup file loaded' : 'Choose .aegisvault file…'}</span>
            <input type="file" accept=".aegisvault,.json" onChange={handleImportFile} style={{ display: 'none' }} />
          </label>
          <input
            type="password"
            value={backupPassword}
            onChange={(e) => setBackupPassword(e.target.value)}
            placeholder="Backup decryption password…"
            style={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 10px', fontSize: 13 }}
          />
          {error && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}
          <button
            type="submit"
            disabled={loading}
            style={{ background: 'var(--accent)', color: '#001E2F', fontWeight: 700, border: 'none', borderRadius: 8, padding: '10px 12px', fontSize: 13, cursor: 'pointer' }}
          >
            {loading ? 'Decrypting…' : 'Import & Unlock'}
          </button>
        </form>
      ) : !status.isUnlocked ? (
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
        </form>
      ) : (
        <>
          {/* Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              onClick={() => setTab('vault')}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', background: tab === 'vault' ? 'rgba(14,165,233,0.15)' : 'var(--surface)', color: tab === 'vault' ? 'var(--accent)' : 'var(--muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Logins ({status.itemCount})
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

              {!query && matches.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--accent)', fontWeight: 700 }}>
                    Matches for {tabOrigin.replace(/^https?:\/\//, '')}
                  </div>
                  {matches.map((m) => (
                    <LoginRow key={m.id} item={m} copiedKey={copiedKey} onCopy={handleCopy} />
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--muted)', fontWeight: 700 }}>
                  {query ? 'Search Results' : 'All Logins'}
                </div>
                {searchResults.map((item) => (
                  <LoginRow key={item.id} item={item} copiedKey={copiedKey} onCopy={handleCopy} />
                ))}
              </div>
            </>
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
}: {
  item: ExtensionLoginSummary;
  copiedKey: string | null;
  onCopy: (id: string, kind: 'user' | 'pass' | 'totp') => Promise<void>;
}) {
  const letter = (item.title.trim()[0] || '?').toUpperCase();
  const tone = getMonogramTone(item.title);
  const [liveTotp, setLiveTotp] = React.useState<{ code: string; secondsRemaining: number } | null>(null);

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
  return (
    <div
      className="milled-glass"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 10, padding: '9px 10px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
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
  );
}
