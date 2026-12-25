import * as React from 'react';
import {
  Shield,
  Lock,
  Search,
  Plus,
  Maximize2,
  KeyRound,
  Star,
  CreditCard,
  FileText,
  Wand2,
  Settings,
  Upload,
  LayoutGrid,
  ArrowLeft,
  Save,
  Eye,
  EyeOff,
  Zap,
} from 'lucide-react';
import {
  getHostname,
  type ExtensionLoginSummary,
  type FilterCategory,
  type OtherItemSummary,
  type StatusResponse,
  type ThemeMode,
  type ViewMode,
} from '../../components/types';
import { VaultItemRow, OtherItemRow } from '../../components/VaultItemRow';
import { ItemDetailPane } from '../../components/ItemDetailPane';
import { GeneratorPanel } from '../../components/GeneratorPanel';
import { ImportWizard } from '../../components/ImportWizard';
import { SettingsPanel } from '../../components/SettingsPanel';

const PAGE_SIZE = 40;

type PopupTab = 'vault' | 'generator' | 'settings';
type RightMode = 'empty' | 'detail' | 'add' | 'generator' | 'import' | 'settings';

export function App({ viewMode = 'popup' }: { viewMode?: ViewMode }) {
  const params = React.useMemo(() => new URLSearchParams(window.location.search), []);
  const isAutofillMode = params.get('mode') === 'autofill';
  const paramTabId = Number(params.get('tabId') || '0');
  const paramOrigin = params.get('origin') || '';

  const [status, setStatus] = React.useState<StatusResponse | null>(null);
  const [theme, setTheme] = React.useState<ThemeMode>('dark');
  const [currentTabId, setCurrentTabId] = React.useState<number>(paramTabId);
  const [tabOrigin, setTabOrigin] = React.useState<string>(paramOrigin);

  const [matches, setMatches] = React.useState<ExtensionLoginSummary[]>([]);
  const [items, setItems] = React.useState<ExtensionLoginSummary[]>([]);
  const [otherItems, setOtherItems] = React.useState<OtherItemSummary[]>([]);
  const [matchCount, setMatchCount] = React.useState(0);
  const [visibleLimit, setVisibleLimit] = React.useState(PAGE_SIZE);

  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterCategory>('all');
  const [popupTab, setPopupTab] = React.useState<PopupTab>('vault');
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [rightMode, setRightMode] = React.useState<RightMode>('empty');
  const [generatorCallback, setGeneratorCallback] = React.useState<((pw: string) => void) | null>(null);

  // Auth state
  const [unlockMethod, setUnlockMethod] = React.useState<'pin' | 'password'>('password');
  const [password, setPassword] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [showUnlockPw, setShowUnlockPw] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  // Add login form state
  const [newLogin, setNewLogin] = React.useState({
    title: '',
    url: '',
    username: '',
    password: '',
    totpSecret: '',
    notes: '',
  });
  const [showNewPw, setShowNewPw] = React.useState(false);

  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // '/' keyboard shortcut to focus search
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const flashCopied = React.useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1600);
  }, []);

  const copySecret = React.useCallback(
    async (text: string, key: string) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        void browser.runtime.sendMessage({ type: 'CLIPBOARD_COPIED', value: text });
        flashCopied(key);
      } catch {
        setError('Clipboard permission unavailable.');
      }
    },
    [flashCopied]
  );

  const loadList = React.useCallback(
    async (q: string, cat: FilterCategory, limit = PAGE_SIZE) => {
      if (cat === 'cards' || cat === 'notes') {
        const res = (await browser.runtime.sendMessage({
          type: 'LIST_OTHER_ITEMS',
          category: cat,
          query: q,
        })) as { ok: boolean; results?: OtherItemSummary[] };
        setOtherItems(res.results ?? []);
        setItems([]);
        setMatchCount(res.results?.length ?? 0);
        return;
      }
      const res = (await browser.runtime.sendMessage({
        type: 'SEARCH_LOGINS',
        query: q,
        limit,
        filter: cat,
      })) as { ok: boolean; results?: ExtensionLoginSummary[]; matchCount?: number };
      setItems(res.results ?? []);
      setOtherItems([]);
      setMatchCount(res.matchCount ?? 0);
    },
    []
  );

  const loadState = React.useCallback(async () => {
    const s = (await browser.runtime.sendMessage({ type: 'GET_STATUS' })) as StatusResponse;
    setStatus(s);
    if (s.theme) setTheme(s.theme);
    if (!s.isUnlocked) {
      setUnlockMethod(s.hasPin ? 'pin' : 'password');
    }

    let origin = paramOrigin;
    let tabId = paramTabId;
    if (!origin || !tabId) {
      try {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        if (!tabId && tabs[0]?.id) tabId = tabs[0].id;
        if (!origin && tabs[0]?.url) origin = new URL(tabs[0].url).origin;
      } catch {
        // Non-standard tab
      }
    }
    setCurrentTabId(tabId);
    setTabOrigin(origin);

    if (s.isUnlocked) {
      if (origin) {
        const m = (await browser.runtime.sendMessage({ type: 'GET_MATCHES', origin })) as {
          ok: boolean;
          matches?: ExtensionLoginSummary[];
        };
        setMatches(m.matches ?? []);
      } else {
        setMatches([]);
      }
      await loadList(query, filter, visibleLimit);
    }
  }, [paramOrigin, paramTabId, query, filter, visibleLimit, loadList]);

  React.useEffect(() => {
    void loadState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleThemeChange = async (next: ThemeMode) => {
    setTheme(next);
    await browser.runtime.sendMessage({ type: 'SET_THEME', theme: next });
  };

  const handleSearchChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setVisibleLimit(PAGE_SIZE);
    void loadList(nextQuery, filter, PAGE_SIZE);
  };

  const handleFilterChange = (nextFilter: FilterCategory) => {
    setFilter(nextFilter);
    setVisibleLimit(PAGE_SIZE);
    if (viewMode === 'fulltab') {
      setRightMode(selectedId ? 'detail' : 'empty');
    } else {
      setSelectedId(null);
      setRightMode('empty');
      setPopupTab('vault');
    }
    void loadList(query, nextFilter, PAGE_SIZE);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage(
      unlockMethod === 'pin'
        ? { type: 'UNLOCK_WITH_PIN', pin }
        : { type: 'UNLOCK', masterPassword: password }
    )) as { ok: boolean; pinWiped?: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Unlock failed.');
      if (res.pinWiped) setUnlockMethod('password');
      return;
    }
    setPassword('');
    setPin('');
    await loadState();
  };

  const handleLock = async () => {
    await browser.runtime.sendMessage({ type: 'LOCK' });
    setSelectedId(null);
    setRightMode('empty');
    setMatches([]);
    setItems([]);
    setOtherItems([]);
    await loadState();
  };

  const handleFillTab = async (id: string) => {
    if (!currentTabId) {
      setError('No active browser tab found.');
      return;
    }
    const res = (await browser.runtime.sendMessage({
      type: 'FILL_TAB_CREDENTIAL',
      tabId: currentTabId,
      id,
    })) as { ok: boolean; error?: string };
    if (!res.ok) {
      setError(res.error ?? 'Could not fill this tab.');
      return;
    }
    if (viewMode === 'popup' || isAutofillMode) {
      window.close();
    } else {
      setNotice('Filled login in active tab.');
    }
  };

  const handleCopyUser = async (id: string) => {
    const res = (await browser.runtime.sendMessage({ type: 'GET_CREDENTIALS', id })) as {
      ok: boolean;
      username?: string;
    };
    if (res.ok && res.username) {
      await copySecret(res.username, `u:${id}`);
      void browser.runtime.sendMessage({ type: 'RECORD_USAGE', id });
    }
  };

  const handleCopyPass = async (id: string) => {
    const res = (await browser.runtime.sendMessage({ type: 'GET_CREDENTIALS', id })) as {
      ok: boolean;
      password?: string;
    };
    if (res.ok && res.password) {
      await copySecret(res.password, `p:${id}`);
      void browser.runtime.sendMessage({ type: 'RECORD_USAGE', id });
    }
  };

  const handleCopyTotp = async (id: string) => {
    const res = (await browser.runtime.sendMessage({ type: 'GET_TOTP', id })) as {
      ok: boolean;
      code?: string;
    };
    if (res.ok && res.code) {
      await copySecret(res.code, `t:${id}`);
    }
  };

  const handleOpenAdd = () => {
    setNewLogin({
      title: tabOrigin ? getHostname(tabOrigin) : '',
      url: tabOrigin || '',
      username: '',
      password: '',
      totpSecret: '',
      notes: '',
    });
    setSelectedId(null);
    setRightMode('add');
    if (viewMode === 'popup') setPopupTab('vault');
  };

  const handleCreateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = (await browser.runtime.sendMessage({
      type: 'ADD_LOGIN',
      title: newLogin.title,
      url: newLogin.url,
      username: newLogin.username,
      password: newLogin.password,
      totpSecret: newLogin.totpSecret,
      notes: newLogin.notes,
    })) as { ok: boolean; id?: string; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not save login.');
      return;
    }
    setNotice('Login saved locally.');
    setNewLogin({ title: '', url: '', username: '', password: '', totpSecret: '', notes: '' });
    if (res.id) {
      setSelectedId(res.id);
      setRightMode('detail');
    } else {
      setRightMode('empty');
    }
    await loadState();
  };

  const openFullTab = () => {
    const url = browser.runtime.getURL('/vault.html');
    void browser.tabs.create({ url });
    if (viewMode === 'popup') window.close();
  };

  const openGeneratorForForm = (cb: (pw: string) => void) => {
    setGeneratorCallback(() => cb);
    if (viewMode === 'popup') {
      setPopupTab('generator');
    } else {
      setRightMode('generator');
    }
  };

  if (!status) {
    return (
      <div className="ext-shell" style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
        Loading AegisVault…
      </div>
    );
  }

  // Onboarding (no vault yet)
  if (!status.hasVault) {
    return (
      <div className="ext-shell">
        <div className="ext-header">
          <div className="ext-brand">
            <div className="ext-logo" aria-hidden="true">
              <Shield size={16} />
            </div>
            <div>
              <div className="ext-title">AegisVault</div>
              <div className="ext-subtitle">
                <span className="ext-dot" aria-hidden="true" /> Offline-First Setup
              </div>
            </div>
          </div>
          {viewMode === 'popup' && (
            <button type="button" className="ext-icon-btn" onClick={openFullTab} aria-label="Open full tab" title="Open Full Tab">
              <Maximize2 size={15} />
            </button>
          )}
        </div>
        <div className="ext-scroll">
          <div style={{ maxWidth: 480, margin: '0 auto' }}>
            <ImportWizard
              hasVault={false}
              isUnlocked={false}
              onComplete={(msg) => {
                if (msg) setNotice(msg);
                void loadState();
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Locked screen
  if (!status.isUnlocked) {
    return (
      <div className="ext-shell">
        <div className="ext-header">
          <div className="ext-brand">
            <div className="ext-logo" aria-hidden="true">
              <Shield size={16} />
            </div>
            <div>
              <div className="ext-title">{status.vaultName}</div>
              <div className="ext-subtitle">
                <Lock size={10} aria-hidden="true" /> Vault Locked
              </div>
            </div>
          </div>
          {viewMode === 'popup' && (
            <button type="button" className="ext-icon-btn" onClick={openFullTab} aria-label="Open full tab" title="Open Full Tab">
              <Maximize2 size={15} />
            </button>
          )}
        </div>

        <div className="ext-scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <form
            className="ext-card"
            onSubmit={(e) => void handleUnlock(e)}
            style={{ width: '100%', maxWidth: 340, display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ textAlign: 'center' }}>
              <div className="ext-logo" style={{ width: 44, height: 44, margin: '0 auto 8px' }}>
                <Lock size={20} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Unlock AegisVault</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                Keys stay strictly in browser RAM.
              </div>
            </div>

            {status.hasPin && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className={`ext-btn${unlockMethod === 'pin' ? ' ext-btn-primary' : ''}`}
                  onClick={() => {
                    setUnlockMethod('pin');
                    setError('');
                  }}
                >
                  6-Digit PIN
                </button>
                <button
                  type="button"
                  className={`ext-btn${unlockMethod === 'password' ? ' ext-btn-primary' : ''}`}
                  onClick={() => {
                    setUnlockMethod('password');
                    setError('');
                  }}
                >
                  Master Password
                </button>
              </div>
            )}

            {error && <div className="ext-alert ext-alert-error">{error}</div>}

            {unlockMethod === 'pin' ? (
              <div>
                <label className="ext-label" htmlFor="unlock-pin">Session PIN</label>
                <input
                  id="unlock-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  className="ext-input mono"
                  style={{ textAlign: 'center', fontSize: 18, letterSpacing: '0.28em' }}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                />
              </div>
            ) : (
              <div>
                <label className="ext-label" htmlFor="unlock-pw">Master Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="unlock-pw"
                    type={showUnlockPw ? 'text' : 'password'}
                    autoFocus
                    className="ext-input"
                    style={{ paddingRight: 36 }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Master Password…"
                  />
                  <button
                    type="button"
                    className="ext-icon-btn"
                    style={{ position: 'absolute', right: 3, top: 3, width: 30, height: 30 }}
                    aria-label={showUnlockPw ? 'Hide password' : 'Show password'}
                    onClick={() => setShowUnlockPw((v) => !v)}
                  >
                    {showUnlockPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            )}

            <button type="submit" className="ext-btn ext-btn-primary" style={{ minHeight: 38 }} disabled={loading}>
              {loading ? 'Unlocking…' : 'Unlock Vault'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Dedicated Autofill picker popup (?mode=autofill)
  if (isAutofillMode) {
    return (
      <div className="ext-shell">
        <div className="ext-header">
          <div className="ext-brand">
            <div className="ext-logo">
              <Zap size={15} />
            </div>
            <div>
              <div className="ext-title">Autofill</div>
              <div className="ext-subtitle">{getHostname(tabOrigin) || 'Current tab'}</div>
            </div>
          </div>
          <button type="button" className="ext-icon-btn" onClick={() => void handleLock()} aria-label="Lock vault">
            <Lock size={15} />
          </button>
        </div>
        <div className="ext-scroll" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {error && <div className="ext-alert ext-alert-error">{error}</div>}
          {matches.length === 0 ? (
            <div className="ext-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
              No logins match {getHostname(tabOrigin)}.
            </div>
          ) : (
            matches.map((m) => (
              <VaultItemRow
                key={m.id}
                item={m}
                isCurrentSite
                copiedKey={copiedKey}
                onSelect={(id) => void handleFillTab(id)}
                onFill={(id) => void handleFillTab(id)}
                onCopyUser={(id) => void handleCopyUser(id)}
                onCopyPass={(id) => void handleCopyPass(id)}
                onCopyTotp={(id) => void handleCopyTotp(id)}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  const hostLabel = getHostname(tabOrigin);
  const currentMatchIds = new Set(matches.map((m) => m.id));
  const isOtherCategory = filter === 'cards' || filter === 'notes';

  const renderAddForm = (showBack: boolean) => (
    <form
      onSubmit={(e) => void handleCreateLogin(e)}
      style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 520 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {showBack && (
          <button type="button" className="ext-icon-btn" onClick={() => setRightMode('empty')} aria-label="Back">
            <ArrowLeft size={16} />
          </button>
        )}
        <div style={{ fontSize: 14, fontWeight: 700 }}>New Login</div>
      </div>

      {error && <div className="ext-alert ext-alert-error">{error}</div>}

      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <label className="ext-label" htmlFor="add-title">Title</label>
          <input
            id="add-title"
            className="ext-input"
            value={newLogin.title}
            onChange={(e) => setNewLogin({ ...newLogin, title: e.target.value })}
            placeholder="e.g. GitHub"
          />
        </div>
        <div>
          <label className="ext-label" htmlFor="add-url">Website URL</label>
          <input
            id="add-url"
            className="ext-input"
            value={newLogin.url}
            spellCheck={false}
            onChange={(e) => setNewLogin({ ...newLogin, url: e.target.value })}
            placeholder="https://github.com"
          />
        </div>
        <div>
          <label className="ext-label" htmlFor="add-user">Username / Email</label>
          <input
            id="add-user"
            className="ext-input"
            value={newLogin.username}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setNewLogin({ ...newLogin, username: e.target.value })}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <label className="ext-label" htmlFor="add-pw" style={{ marginBottom: 0 }}>Password</label>
            <button
              type="button"
              className="ext-btn ext-btn-ghost"
              style={{ minHeight: 22, padding: '0 6px', fontSize: 11, color: 'var(--accent-hover)' }}
              onClick={() => openGeneratorForForm((pw) => setNewLogin((prev) => ({ ...prev, password: pw })))}
            >
              <Wand2 size={11} /> Generate
            </button>
          </div>
          <div style={{ position: 'relative' }}>
            <input
              id="add-pw"
              type={showNewPw ? 'text' : 'password'}
              className="ext-input mono"
              style={{ paddingRight: 36 }}
              value={newLogin.password}
              autoComplete="new-password"
              onChange={(e) => setNewLogin({ ...newLogin, password: e.target.value })}
              placeholder="Enter password…"
            />
            <button
              type="button"
              className="ext-icon-btn"
              style={{ position: 'absolute', right: 3, top: 3, width: 30, height: 30 }}
              aria-label={showNewPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowNewPw((v) => !v)}
            >
              {showNewPw ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </div>
        <div>
          <label className="ext-label" htmlFor="add-totp">2FA / TOTP Secret (optional)</label>
          <input
            id="add-totp"
            className="ext-input mono"
            value={newLogin.totpSecret}
            spellCheck={false}
            onChange={(e) => setNewLogin({ ...newLogin, totpSecret: e.target.value })}
            placeholder="JBSWY3DPEHPK3PXP…"
          />
        </div>
        <div>
          <label className="ext-label" htmlFor="add-notes">Notes (optional)</label>
          <textarea
            id="add-notes"
            className="ext-textarea"
            value={newLogin.notes}
            onChange={(e) => setNewLogin({ ...newLogin, notes: e.target.value })}
            placeholder="Recovery hints…"
          />
        </div>
        <button type="submit" className="ext-btn ext-btn-primary" disabled={loading}>
          <Save size={13} /> {loading ? 'Saving…' : 'Save Login'}
        </button>
      </div>
    </form>
  );

  // FULL-TAB 3-COLUMN MASTER-DETAIL MODE
  if (viewMode === 'fulltab') {
    const navItems: Array<{ id: FilterCategory; label: string; icon: React.ComponentType<{ size?: number }>; count?: number }> = [
      { id: 'all', label: 'All Logins', icon: LayoutGrid, count: status.itemCount },
      { id: 'favorites', label: 'Favorites', icon: Star },
      { id: 'totp', label: '2FA / TOTP', icon: KeyRound },
      { id: 'cards', label: 'Cards', icon: CreditCard, count: status.cardsCount ?? 0 },
      { id: 'notes', label: 'Secure Notes', icon: FileText, count: status.notesCount ?? 0 },
    ];

    return (
      <div className="fulltab-grid">
        {/* Column 1: Sidebar */}
        <aside className="fulltab-sidebar" style={{ padding: 14, gap: 16 }}>
          <div className="ext-brand">
            <div className="ext-logo" style={{ width: 34, height: 34 }}>
              <Shield size={17} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="ext-title">{status.vaultName}</div>
              <div className="ext-subtitle">
                <span className="ext-dot" aria-hidden="true" /> Offline • RAM Only
              </div>
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 3 }} aria-label="Vault sections">
            {navItems.map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                type="button"
                className={`fulltab-nav-item${filter === id && rightMode !== 'generator' && rightMode !== 'import' && rightMode !== 'settings' ? ' active' : ''}`}
                onClick={() => handleFilterChange(id)}
              >
                <Icon size={15} />
                <span>{label}</span>
                {count !== undefined && <span className="fulltab-nav-count">{count}</span>}
              </button>
            ))}
          </nav>

          <div style={{ height: 1, background: 'var(--border)' }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <button
              type="button"
              className={`fulltab-nav-item${rightMode === 'generator' ? ' active' : ''}`}
              onClick={() => {
                setGeneratorCallback(null);
                setRightMode('generator');
              }}
            >
              <Wand2 size={15} /> Generator
            </button>
            <button
              type="button"
              className={`fulltab-nav-item${rightMode === 'import' ? ' active' : ''}`}
              onClick={() => setRightMode('import')}
            >
              <Upload size={15} /> Import / Export
            </button>
            <button
              type="button"
              className={`fulltab-nav-item${rightMode === 'settings' ? ' active' : ''}`}
              onClick={() => setRightMode('settings')}
            >
              <Settings size={15} /> Settings
            </button>
          </div>

          <div style={{ marginTop: 'auto' }}>
            <button type="button" className="ext-btn" style={{ width: '100%' }} onClick={() => void handleLock()}>
              <Lock size={14} /> Lock Vault
            </button>
          </div>
        </aside>

        {/* Column 2: Item List */}
        <section className="fulltab-list">
          <div style={{ padding: 12, borderBottom: '1px solid var(--border)', display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
              <input
                ref={searchInputRef}
                className="ext-input"
                style={{ paddingLeft: 32 }}
                value={query}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search vault… (/)"
                aria-label="Search vault"
              />
            </div>
            <button type="button" className="ext-btn ext-btn-primary" onClick={handleOpenAdd}>
              <Plus size={14} /> New
            </button>
          </div>

          <div className="ext-scroll" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {isOtherCategory ? (
              otherItems.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                  No {filter === 'cards' ? 'cards' : 'secure notes'} found in this backup.
                </div>
              ) : (
                otherItems.map((item) => (
                  <OtherItemRow
                    key={item.id}
                    item={item}
                    selected={selectedId === item.id && rightMode === 'detail'}
                    onSelect={(id) => {
                      setSelectedId(id);
                      setRightMode('detail');
                    }}
                  />
                ))
              )
            ) : items.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                No matching logins.
              </div>
            ) : (
              <>
                {items.map((item) => (
                  <VaultItemRow
                    key={item.id}
                    item={item}
                    selected={selectedId === item.id && rightMode === 'detail'}
                    isCurrentSite={currentMatchIds.has(item.id)}
                    copiedKey={copiedKey}
                    onSelect={(id) => {
                      setSelectedId(id);
                      setRightMode('detail');
                    }}
                    onFill={(id) => void handleFillTab(id)}
                    onCopyUser={(id) => void handleCopyUser(id)}
                    onCopyPass={(id) => void handleCopyPass(id)}
                    onCopyTotp={(id) => void handleCopyTotp(id)}
                  />
                ))}
                {items.length < matchCount && (
                  <button
                    type="button"
                    className="ext-btn"
                    style={{ width: '100%', marginTop: 4 }}
                    onClick={() => {
                      const next = visibleLimit + PAGE_SIZE;
                      setVisibleLimit(next);
                      void loadList(query, filter, next);
                    }}
                  >
                    Load more ({matchCount - items.length} remaining)
                  </button>
                )}
              </>
            )}
          </div>
        </section>

        {/* Column 3: Detail / Editor / Tool Pane */}
        <main className="fulltab-detail">
          {notice && (
            <div style={{ padding: '10px 16px 0' }}>
              <div className="ext-alert ext-alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{notice}</span>
                <button type="button" className="ext-btn ext-btn-ghost" style={{ minHeight: 22, padding: '0 6px' }} onClick={() => setNotice('')}>
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {rightMode === 'detail' && selectedId ? (
            <ItemDetailPane
              itemId={selectedId}
              isCurrentSite={currentMatchIds.has(selectedId)}
              copiedKey={copiedKey}
              onFill={(id) => void handleFillTab(id)}
              onCopy={(text, key) => void copySecret(text, key)}
              onChanged={() => void loadState()}
              onDeleted={() => {
                setSelectedId(null);
                setRightMode('empty');
                setNotice('Login deleted.');
                void loadState();
              }}
              onOpenGenerator={openGeneratorForForm}
            />
          ) : rightMode === 'add' ? (
            renderAddForm(false)
          ) : rightMode === 'generator' ? (
            <GeneratorPanel
              copiedKey={copiedKey}
              onCopy={(val, key) => void copySecret(val, key)}
              onUsePassword={
                generatorCallback
                  ? (pw) => {
                      generatorCallback(pw);
                      setGeneratorCallback(null);
                      setRightMode(selectedId ? 'detail' : 'add');
                    }
                  : undefined
              }
            />
          ) : rightMode === 'import' ? (
            <ImportWizard
              hasVault={status.hasVault}
              isUnlocked={status.isUnlocked}
              onComplete={(msg) => {
                if (msg) setNotice(msg);
                setRightMode('empty');
                void loadState();
              }}
            />
          ) : rightMode === 'settings' ? (
            <SettingsPanel
              status={status}
              theme={theme}
              onThemeChange={(t) => void handleThemeChange(t)}
              onOpenImport={() => setRightMode('import')}
              onRefresh={() => void loadState()}
            />
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', padding: 24, textAlign: 'center', gap: 10 }}>
              <div className="ext-logo" style={{ width: 52, height: 52 }}>
                <Shield size={24} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>Select an item to inspect</div>
              <div style={{ fontSize: 12.5, maxWidth: 320 }}>
                Press <span className="mono">/</span> to search instantly, or <span className="mono">Ctrl+Shift+L</span> on any login page to autofill.
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // POPUP MODE (384×580px)
  return (
    <div className="ext-shell">
      {/* Top Bar */}
      <header className="ext-header">
        <div className="ext-brand">
          <div className="ext-logo" aria-hidden="true">
            <Shield size={15} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ext-title">{status.vaultName}</div>
            <div className="ext-subtitle">
              <span className="ext-dot" aria-hidden="true" /> Offline • {status.itemCount} logins
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button type="button" className="ext-icon-btn" onClick={handleOpenAdd} aria-label="Add login" title="Add Login">
            <Plus size={16} />
          </button>
          <button type="button" className="ext-icon-btn" onClick={openFullTab} aria-label="Open full tab" title="Open Full Tab">
            <Maximize2 size={14} />
          </button>
          <button type="button" className="ext-icon-btn" onClick={() => void handleLock()} aria-label="Lock vault" title="Lock Vault">
            <Lock size={14} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="ext-scroll">
        {notice && (
          <div style={{ padding: '8px 12px 0' }}>
            <div className="ext-alert ext-alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
              <span>{notice}</span>
              <button type="button" className="ext-btn ext-btn-ghost" style={{ minHeight: 20, padding: '0 4px', fontSize: 11 }} onClick={() => setNotice('')}>
                OK
              </button>
            </div>
          </div>
        )}

        {popupTab === 'generator' ? (
          <GeneratorPanel
            copiedKey={copiedKey}
            onCopy={(val, key) => void copySecret(val, key)}
            onUsePassword={
              generatorCallback
                ? (pw) => {
                    generatorCallback(pw);
                    setGeneratorCallback(null);
                    setPopupTab('vault');
                  }
                : undefined
            }
          />
        ) : popupTab === 'settings' ? (
          rightMode === 'import' ? (
            <ImportWizard
              hasVault={status.hasVault}
              isUnlocked={status.isUnlocked}
              onCancel={() => setRightMode('empty')}
              onComplete={(msg) => {
                if (msg) setNotice(msg);
                setRightMode('empty');
                setPopupTab('vault');
                void loadState();
              }}
            />
          ) : (
            <SettingsPanel
              status={status}
              theme={theme}
              onThemeChange={(t) => void handleThemeChange(t)}
              onOpenImport={() => setRightMode('import')}
              onRefresh={() => void loadState()}
            />
          )
        ) : rightMode === 'detail' && selectedId ? (
          <ItemDetailPane
            itemId={selectedId}
            isCurrentSite={currentMatchIds.has(selectedId)}
            showBack
            copiedKey={copiedKey}
            onBack={() => {
              setSelectedId(null);
              setRightMode('empty');
            }}
            onFill={(id) => void handleFillTab(id)}
            onCopy={(text, key) => void copySecret(text, key)}
            onChanged={() => void loadState()}
            onDeleted={() => {
              setSelectedId(null);
              setRightMode('empty');
              setNotice('Login deleted.');
              void loadState();
            }}
            onOpenGenerator={openGeneratorForForm}
          />
        ) : rightMode === 'add' ? (
          renderAddForm(true)
        ) : (
          <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Search & Filter Pills */}
            <div style={{ position: 'sticky', top: 0, background: 'var(--bg)', paddingBottom: 4, zIndex: 2, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
                <input
                  ref={searchInputRef}
                  className="ext-input"
                  style={{ paddingLeft: 32 }}
                  value={query}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search logins… (/)"
                  aria-label="Search logins"
                />
              </div>

              <div className="ext-pill-row" role="tablist" aria-label="Filter items">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'favorites', label: 'Favorites' },
                    { id: 'totp', label: '2FA' },
                    { id: 'cards', label: 'Cards' },
                    { id: 'notes', label: 'Notes' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === pill.id}
                    className={`ext-pill${filter === pill.id ? ' active' : ''}`}
                    onClick={() => handleFilterChange(pill.id)}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Current Site Matches */}
            {!query && filter === 'all' && matches.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="ext-section-hdr">
                  <span>This Site ({hostLabel})</span>
                  <span>{matches.length}</span>
                </div>
                {matches.map((m) => (
                  <VaultItemRow
                    key={`m-${m.id}`}
                    item={m}
                    isCurrentSite
                    copiedKey={copiedKey}
                    onSelect={(id) => {
                      setSelectedId(id);
                      setRightMode('detail');
                    }}
                    onFill={(id) => void handleFillTab(id)}
                    onCopyUser={(id) => void handleCopyUser(id)}
                    onCopyPass={(id) => void handleCopyPass(id)}
                    onCopyTotp={(id) => void handleCopyTotp(id)}
                  />
                ))}
              </div>
            )}

            {/* Main List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="ext-section-hdr">
                <span>
                  {isOtherCategory
                    ? filter === 'cards'
                      ? 'Payment Cards'
                      : 'Secure Notes'
                    : query
                      ? 'Search Results'
                      : filter === 'all'
                        ? 'Pinned & Recently Used'
                        : filter === 'favorites'
                          ? 'Favorites'
                          : '2FA / TOTP'}
                </span>
                <span>{matchCount}</span>
              </div>

              {isOtherCategory ? (
                otherItems.length === 0 ? (
                  <div className="ext-card" style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
                    No {filter === 'cards' ? 'cards' : 'notes'} in this backup.
                  </div>
                ) : (
                  otherItems.map((item) => (
                    <OtherItemRow
                      key={item.id}
                      item={item}
                      onSelect={(id) => {
                        setSelectedId(id);
                        setRightMode('detail');
                      }}
                    />
                  ))
                )
              ) : items.length === 0 ? (
                <div className="ext-card" style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
                  No matching logins.
                </div>
              ) : (
                <>
                  {items.map((item) => (
                    <VaultItemRow
                      key={item.id}
                      item={item}
                      isCurrentSite={currentMatchIds.has(item.id)}
                      copiedKey={copiedKey}
                      onSelect={(id) => {
                        setSelectedId(id);
                        setRightMode('detail');
                      }}
                      onFill={(id) => void handleFillTab(id)}
                      onCopyUser={(id) => void handleCopyUser(id)}
                      onCopyPass={(id) => void handleCopyPass(id)}
                      onCopyTotp={(id) => void handleCopyTotp(id)}
                    />
                  ))}
                  {items.length < matchCount && (
                    <button
                      type="button"
                      className="ext-btn"
                      style={{ width: '100%' }}
                      onClick={() => {
                        const next = visibleLimit + PAGE_SIZE;
                        setVisibleLimit(next);
                        void loadList(query, filter, next);
                      }}
                    >
                      Show more ({matchCount - items.length} left)
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation Bar */}
      <nav className="ext-bottom-nav" aria-label="Primary navigation">
        <button
          type="button"
          className={`ext-nav-btn${popupTab === 'vault' ? ' active' : ''}`}
          onClick={() => {
            setPopupTab('vault');
            setRightMode('empty');
            setSelectedId(null);
          }}
        >
          <Shield size={16} />
          <span>Vault</span>
        </button>
        <button
          type="button"
          className={`ext-nav-btn${popupTab === 'generator' ? ' active' : ''}`}
          onClick={() => {
            setGeneratorCallback(null);
            setPopupTab('generator');
          }}
        >
          <Wand2 size={16} />
          <span>Generator</span>
        </button>
        <button
          type="button"
          className={`ext-nav-btn${popupTab === 'settings' ? ' active' : ''}`}
          onClick={() => {
            setPopupTab('settings');
            setRightMode('empty');
          }}
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
