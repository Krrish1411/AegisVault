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
  Landmark,
  ShieldCheck,
  Terminal,
  LayoutDashboard,
  Activity,
  Eye,
  EyeOff,
  Zap,
} from 'lucide-react';
import {
  getHostname,
  getMonogram,
  type ExtensionLoginSummary,
  type FullItemRecord,
  type HealthSummaryResponse,
  type PaletteMode,
  type SortMode,
  type StatusResponse,
  type ThemeMode,
  type UniversalItemSummary,
  type VaultCategory,
  type ViewMode,
} from '../../components/types';
import { VaultItemRow } from '../../components/VaultItemRow';
import { UniversalItemPane } from '../../components/UniversalItemPane';
import { UniversalItemForm } from '../../components/UniversalItemForm';
import { ExtensionDashboard } from '../../components/ExtensionDashboard';
import { ExtensionHealthView } from '../../components/ExtensionHealthView';
import { GeneratorPanel } from '../../components/GeneratorPanel';
import { ImportWizard } from '../../components/ImportWizard';
import { SettingsPanel } from '../../components/SettingsPanel';
import { useSlidingPill } from '../../components/motion';

const PAGE_SIZE = 50;

type PopupTab = 'vault' | 'dashboard' | 'generator' | 'settings';
type RightMode = 'empty' | 'detail' | 'form';

const POPUP_PILLS: Array<{ id: VaultCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'passwords', label: 'Passwords' },
  { id: 'banking', label: 'Banks' },
  { id: 'cards', label: 'Cards' },
  { id: 'identity', label: 'Identity' },
  { id: 'notes', label: 'Notes' },
  { id: 'developer', label: 'Dev' },
];

export function App({ viewMode = 'popup' }: { viewMode?: ViewMode }) {
  const params = React.useMemo(() => new URLSearchParams(window.location.search), []);
  const isAutofillMode = params.get('mode') === 'autofill';
  const paramTabId = Number(params.get('tabId') || '0');
  const paramOrigin = params.get('origin') || '';

  const [status, setStatus] = React.useState<StatusResponse | null>(null);
  const [theme, setTheme] = React.useState<ThemeMode>('dark');
  const [palette, setPalette] = React.useState<PaletteMode>('luma');
  const [currentTabId, setCurrentTabId] = React.useState<number>(paramTabId);
  const [tabOrigin, setTabOrigin] = React.useState<string>(paramOrigin);

  const [matches, setMatches] = React.useState<ExtensionLoginSummary[]>([]);
  const [items, setItems] = React.useState<UniversalItemSummary[]>([]);
  const [matchCount, setMatchCount] = React.useState(0);
  const [visibleLimit, setVisibleLimit] = React.useState(PAGE_SIZE);
  const [health, setHealth] = React.useState<HealthSummaryResponse | null>(null);

  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState<VaultCategory>(
    viewMode === 'fulltab' ? 'dashboard' : 'all'
  );
  const [sortMode, setSortMode] = React.useState<SortMode>('recent');
  const [popupTab, setPopupTab] = React.useState<PopupTab>('vault');
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [editingItem, setEditingItem] = React.useState<FullItemRecord | null>(null);
  const [rightMode, setRightMode] = React.useState<RightMode>('empty');

  // Auth state
  const [unlockMethod, setUnlockMethod] = React.useState<'pin' | 'password'>('password');
  const [password, setPassword] = React.useState('');
  const [pin, setPin] = React.useState('');
  const [showUnlockPw, setShowUnlockPw] = React.useState(false);
  const [authShake, setAuthShake] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const popupPill = useSlidingPill(category, status?.isUnlocked ? 'open' : 'closed');
  const bottomNavPill = useSlidingPill(popupTab, status?.isUnlocked ? 'open' : 'closed');

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  React.useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
  }, [palette]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (rightMode !== 'empty') {
          setRightMode('empty');
          setEditingItem(null);
        } else if (query) {
          setQuery('');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rightMode, query]);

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
    async (q: string, cat: VaultCategory, sort: SortMode, limit = PAGE_SIZE) => {
      const targetCat: VaultCategory =
        cat === 'dashboard' || cat === 'health' || cat === 'generator' || cat === 'import' || cat === 'settings'
          ? 'all'
          : cat;
      const res = (await browser.runtime.sendMessage({
        type: 'LIST_ITEMS',
        category: targetCat,
        query: q,
        sort,
        limit,
      })) as { ok: boolean; results?: UniversalItemSummary[]; matchCount?: number };
      setItems(res.results ?? []);
      setMatchCount(res.matchCount ?? 0);
    },
    []
  );

  const loadHealth = React.useCallback(async () => {
    const res = (await browser.runtime.sendMessage({ type: 'GET_HEALTH_SUMMARY' })) as HealthSummaryResponse;
    if (res?.ok) setHealth(res);
  }, []);

  const loadState = React.useCallback(async () => {
    const s = (await browser.runtime.sendMessage({ type: 'GET_STATUS' })) as StatusResponse;
    setStatus(s);
    if (s.theme) setTheme(s.theme);
    if (s.palette) setPalette(s.palette);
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
        // Ignore restricted tab URLs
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
      await loadList(query, category, sortMode, visibleLimit);
      void loadHealth();
    }
  }, [paramOrigin, paramTabId, query, category, sortMode, visibleLimit, loadList, loadHealth]);

  React.useEffect(() => {
    void loadState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleThemeChange = async (next: ThemeMode) => {
    setTheme(next);
    await browser.runtime.sendMessage({ type: 'SET_THEME', theme: next });
  };

  const handlePaletteChange = async (next: PaletteMode) => {
    setPalette(next);
    await browser.runtime.sendMessage({ type: 'SET_PALETTE', palette: next });
  };

  const handleCategoryChange = (next: VaultCategory) => {
    setCategory(next);
    setVisibleLimit(PAGE_SIZE);
    setEditingItem(null);
    if (viewMode === 'popup') {
      if (next === 'dashboard') {
        setPopupTab('dashboard');
      } else if (next === 'generator') {
        setPopupTab('generator');
      } else if (next === 'settings' || next === 'import') {
        setPopupTab('settings');
      } else {
        setPopupTab('vault');
        setSelectedId(null);
        setRightMode('empty');
      }
    } else {
      if (next === 'dashboard' || next === 'health' || next === 'generator' || next === 'import' || next === 'settings') {
        setRightMode('empty');
      }
    }
    void loadList(query, next, sortMode, PAGE_SIZE);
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
      setAuthShake(true);
      window.setTimeout(() => setAuthShake(false), 360);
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
    setEditingItem(null);
    setRightMode('empty');
    setMatches([]);
    setItems([]);
    setHealth(null);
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
    setEditingItem(null);
    setSelectedId(null);
    setRightMode('form');
    if (viewMode === 'popup') setPopupTab('vault');
    else if (
      category === 'dashboard' ||
      category === 'health' ||
      category === 'generator' ||
      category === 'import' ||
      category === 'settings'
    ) {
      setCategory('all');
    }
  };

  const openFullTab = () => {
    const url = browser.runtime.getURL('/vault.html');
    void browser.tabs.create({ url });
    if (viewMode === 'popup') window.close();
  };

  const openItemDetail = (id: string) => {
    setSelectedId(id);
    setEditingItem(null);
    setRightMode('detail');
    if (viewMode === 'popup') setPopupTab('vault');
    else if (category === 'dashboard' || category === 'health') setCategory('all');
  };

  if (!status) {
    return (
      <div className="ext-shell ext-page-bg" style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
        Loading AegisVault…
      </div>
    );
  }

  // Onboarding
  if (!status.hasVault) {
    return (
      <div className="ext-shell ext-page-bg">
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
            <button type="button" className="ext-icon-btn" onClick={openFullTab} aria-label="Open full tab">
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

  // Locked Screen
  if (!status.isUnlocked) {
    return (
      <div className="ext-shell ext-page-bg">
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
            <button type="button" className="ext-icon-btn" onClick={openFullTab} aria-label="Open full tab">
              <Maximize2 size={15} />
            </button>
          )}
        </div>
        <div className="ext-scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <form
            className={`vault-panel panel-enter${authShake ? ' shake-error' : ''}`}
            onSubmit={(e) => void handleUnlock(e)}
            style={{ width: '100%', maxWidth: 340, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ textAlign: 'center' }}>
              <div className="ext-logo" style={{ width: 46, height: 46, margin: '0 auto 10px' }}>
                <Lock size={21} />
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 700 }}>Unlock AegisVault</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                Decrypted vault stays strictly in browser RAM.
              </div>
            </div>

            {status.hasPin && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className={`ext-btn tactile-btn${unlockMethod === 'pin' ? ' ext-btn-primary' : ''}`}
                  onClick={() => {
                    setUnlockMethod('pin');
                    setError('');
                  }}
                >
                  6-Digit PIN
                </button>
                <button
                  type="button"
                  className={`ext-btn tactile-btn${unlockMethod === 'password' ? ' ext-btn-primary' : ''}`}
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
                  style={{ textAlign: 'center', fontSize: 19, letterSpacing: '0.28em' }}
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

            <button type="submit" className="ext-btn ext-btn-primary tactile-btn" style={{ minHeight: 38 }} disabled={loading}>
              {loading ? 'Unlocking…' : 'Unlock Vault'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Dedicated Autofill Picker Popup
  if (isAutofillMode) {
    return (
      <div className="ext-shell ext-page-bg">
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
            <div className="vault-panel" style={{ padding: 16, textAlign: 'center', color: 'var(--muted)' }}>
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
  const counts = status.counts;

  const renderUniversalRow = (item: UniversalItemSummary) => {
    const tone = getMonogram(item.title);
    const isPasswordLike = item.category === 'passwords' || item.type === 'bank_login';
    if (isPasswordLike) {
      return (
        <VaultItemRow
          key={item.id}
          item={{
            id: item.id,
            title: item.title,
            username: item.subtitle,
            hasTotp: item.hasTotp,
            favorite: item.favorite,
            urls: item.urls,
          }}
          selected={selectedId === item.id && rightMode === 'detail'}
          isCurrentSite={currentMatchIds.has(item.id)}
          copiedKey={copiedKey}
          onSelect={openItemDetail}
          onFill={(id) => void handleFillTab(id)}
          onCopyUser={(id) => void handleCopyUser(id)}
          onCopyPass={(id) => void handleCopyPass(id)}
          onCopyTotp={(id) => void handleCopyTotp(id)}
        />
      );
    }
    return (
      <div
        key={item.id}
        className={`ext-item-row lift-card${selectedId === item.id && rightMode === 'detail' ? ' selected' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => openItemDetail(item.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openItemDetail(item.id);
          }
        }}
      >
        <div
          className="ext-monogram"
          style={{ background: tone.bg, color: tone.fg, borderColor: 'transparent' }}
        >
          {tone.initials}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontWeight: 600, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.title}
            </span>
            {item.favorite && <Star size={10} fill="var(--warning)" color="var(--warning)" />}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.subtitle}
          </div>
        </div>
        <span
          style={{
            fontSize: 9.5,
            fontWeight: 700,
            padding: '2px 6px',
            borderRadius: 999,
            background: 'var(--surface-elevated)',
            color: 'var(--muted)',
            flexShrink: 0,
          }}
        >
          {item.badge}
        </span>
      </div>
    );
  };

  // FULL-TAB 3-COLUMN NATIVE SECOND-APP SHELL
  if (viewMode === 'fulltab') {
    const isWideView =
      category === 'dashboard' ||
      category === 'health' ||
      category === 'generator' ||
      category === 'import' ||
      category === 'settings';

    const sidebarNav: Array<{ id: VaultCategory; label: string; icon: React.ComponentType<{ size?: number }>; count?: number }> = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'all', label: 'All Items', icon: LayoutGrid, count: counts?.all },
      { id: 'favorites', label: 'Favorites', icon: Star, count: counts?.favorites },
      { id: 'passwords', label: 'Passwords & 2FA', icon: KeyRound, count: counts?.passwords },
      { id: 'banking', label: 'Banks & UPI', icon: Landmark, count: counts?.banking },
      { id: 'cards', label: 'Cards', icon: CreditCard, count: counts?.cards },
      { id: 'identity', label: 'Identity & Docs', icon: ShieldCheck, count: counts?.identity },
      { id: 'notes', label: 'Secure Notes', icon: FileText, count: counts?.notes },
      { id: 'developer', label: 'Developer Keys', icon: Terminal, count: counts?.developer },
    ];

    return (
      <div className={`fulltab-grid ext-page-bg${isWideView ? ' wide-view' : ''}`}>
        {/* Sidebar */}
        <aside className="fulltab-sidebar" style={{ padding: 14, gap: 12 }}>
          <div className="ext-brand">
            <div className="ext-logo" style={{ width: 34, height: 34 }}>
              <Shield size={17} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="ext-title">{status.vaultName}</div>
              <div className="ext-subtitle">
                <span className="ext-dot" aria-hidden="true" /> Private / Offline
              </div>
            </div>
          </div>

          <button type="button" className="ext-btn ext-btn-primary tactile-btn" style={{ width: '100%' }} onClick={handleOpenAdd}>
            <Plus size={14} /> New Item
          </button>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }} aria-label="Vault navigation">
            {sidebarNav.map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                type="button"
                className={`fulltab-nav-item${category === id ? ' active' : ''}`}
                onClick={() => handleCategoryChange(id)}
              >
                <Icon size={15} />
                <span>{label}</span>
                {count !== undefined && <span className="fulltab-nav-count">{count}</span>}
              </button>
            ))}
          </nav>

          <div style={{ height: 1, background: 'var(--border)' }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <button type="button" className={`fulltab-nav-item${category === 'health' ? ' active' : ''}`} onClick={() => handleCategoryChange('health')}>
              <Activity size={15} /> Security Health
            </button>
            <button type="button" className={`fulltab-nav-item${category === 'generator' ? ' active' : ''}`} onClick={() => handleCategoryChange('generator')}>
              <Wand2 size={15} /> Generator
            </button>
            <button type="button" className={`fulltab-nav-item${category === 'import' ? ' active' : ''}`} onClick={() => handleCategoryChange('import')}>
              <Upload size={15} /> Import / Sync
            </button>
            <button type="button" className={`fulltab-nav-item${category === 'settings' ? ' active' : ''}`} onClick={() => handleCategoryChange('settings')}>
              <Settings size={15} /> Settings
            </button>
          </div>

          <div style={{ marginTop: 'auto' }}>
            <button type="button" className="ext-btn tactile-btn" style={{ width: '100%' }} onClick={() => void handleLock()}>
              <Lock size={14} /> Lock Vault
            </button>
          </div>
        </aside>

        {/* Middle Item List */}
        {!isWideView && (
          <section className="fulltab-list">
            <div style={{ padding: 12, borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
                <input
                  ref={searchInputRef}
                  className="ext-input"
                  style={{ paddingLeft: 32 }}
                  value={query}
                  onChange={(e) => {
                    const q = e.target.value;
                    setQuery(q);
                    void loadList(q, category, sortMode, PAGE_SIZE);
                  }}
                  placeholder="Search all records… (/)"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{matchCount} item(s)</span>
                <select
                  aria-label="Sort items"
                  value={sortMode}
                  onChange={(e) => {
                    const next = e.target.value as SortMode;
                    setSortMode(next);
                    void loadList(query, category, next, visibleLimit);
                  }}
                  style={{ fontSize: 11, border: '1px solid var(--border)', borderRadius: 6, padding: '2px 6px' }}
                >
                  <option value="recent">Recently Used</option>
                  <option value="updated">Recently Updated</option>
                  <option value="title">A–Z</option>
                </select>
              </div>
            </div>

            <div className="ext-scroll" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {items.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                  No matching items in this section.
                </div>
              ) : (
                <>
                  {items.map(renderUniversalRow)}
                  {items.length < matchCount && (
                    <button
                      type="button"
                      className="ext-btn tactile-btn"
                      onClick={() => {
                        const next = visibleLimit + PAGE_SIZE;
                        setVisibleLimit(next);
                        void loadList(query, category, sortMode, next);
                      }}
                    >
                      Load more ({matchCount - items.length} left)
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* Right Workspace Pane */}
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

          {category === 'dashboard' ? (
            <ExtensionDashboard
              status={status}
              health={health}
              siteMatches={matches}
              recentItems={items}
              tabOrigin={tabOrigin}
              onNavigate={handleCategoryChange}
              onAddNew={handleOpenAdd}
              onFillTab={(id) => void handleFillTab(id)}
              onSelectItem={openItemDetail}
            />
          ) : category === 'health' ? (
            <ExtensionHealthView
              health={health}
              onRefresh={() => void loadHealth()}
              onSelectFix={openItemDetail}
            />
          ) : category === 'generator' ? (
            <GeneratorPanel copiedKey={copiedKey} onCopy={(v, k) => void copySecret(v, k)} />
          ) : category === 'import' ? (
            <ImportWizard
              hasVault={status.hasVault}
              isUnlocked={status.isUnlocked}
              onComplete={(msg) => {
                if (msg) setNotice(msg);
                setCategory('all');
                void loadState();
              }}
            />
          ) : category === 'settings' ? (
            <SettingsPanel
              status={status}
              theme={theme}
              palette={palette}
              onThemeChange={(t) => void handleThemeChange(t)}
              onPaletteChange={(p) => void handlePaletteChange(p)}
              onOpenImport={() => setCategory('import')}
              onRefresh={() => void loadState()}
            />
          ) : rightMode === 'form' ? (
            <UniversalItemForm
              existingItem={editingItem}
              defaultUrl={tabOrigin}
              onCancel={() => setRightMode(editingItem ? 'detail' : 'empty')}
              onSaved={(id) => {
                setSelectedId(id);
                setEditingItem(null);
                setRightMode('detail');
                setNotice('Saved & encrypted locally.');
                void loadState();
              }}
            />
          ) : rightMode === 'detail' && selectedId ? (
            <UniversalItemPane
              itemId={selectedId}
              isCurrentSite={currentMatchIds.has(selectedId)}
              onFill={(id) => void handleFillTab(id)}
              onEdit={(rec) => {
                setEditingItem(rec);
                setRightMode('form');
              }}
              onChanged={() => void loadState()}
              onDeleted={() => {
                setSelectedId(null);
                setRightMode('empty');
                setNotice('Item deleted.');
                void loadState();
              }}
            />
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', padding: 24, textAlign: 'center', gap: 10 }}>
              <div className="ext-logo" style={{ width: 52, height: 52 }}>
                <Shield size={24} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>Select an item to view or edit</div>
              <div style={{ fontSize: 12.5, maxWidth: 320 }}>
                Press <span className="mono">/</span> to search across all 29 item types, or <span className="mono">Ctrl+Shift+L</span> to autofill.
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // POPUP MODE (392×600px)
  return (
    <div className="ext-shell ext-page-bg">
      <header className="ext-header">
        <div className="ext-brand">
          <div className="ext-logo" aria-hidden="true">
            <Shield size={15} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ext-title">{status.vaultName}</div>
            <div className="ext-subtitle">
              <span className="ext-dot" aria-hidden="true" /> Offline • {counts?.all ?? status.itemCount} items
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button type="button" className="ext-icon-btn" onClick={handleOpenAdd} aria-label="New item" title="New Item">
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

        {popupTab === 'dashboard' ? (
          <ExtensionDashboard
            status={status}
            health={health}
            siteMatches={matches}
            recentItems={items}
            tabOrigin={tabOrigin}
            isPopup
            onNavigate={handleCategoryChange}
            onAddNew={handleOpenAdd}
            onOpenFullTab={openFullTab}
            onFillTab={(id) => void handleFillTab(id)}
            onSelectItem={openItemDetail}
          />
        ) : popupTab === 'generator' ? (
          <GeneratorPanel copiedKey={copiedKey} onCopy={(val, key) => void copySecret(val, key)} />
        ) : popupTab === 'settings' ? (
          category === 'import' ? (
            <ImportWizard
              hasVault={status.hasVault}
              isUnlocked={status.isUnlocked}
              onCancel={() => setCategory('all')}
              onComplete={(msg) => {
                if (msg) setNotice(msg);
                setCategory('all');
                setPopupTab('vault');
                void loadState();
              }}
            />
          ) : (
            <SettingsPanel
              status={status}
              theme={theme}
              palette={palette}
              onThemeChange={(t) => void handleThemeChange(t)}
              onPaletteChange={(p) => void handlePaletteChange(p)}
              onOpenImport={() => setCategory('import')}
              onRefresh={() => void loadState()}
            />
          )
        ) : rightMode === 'form' ? (
          <UniversalItemForm
            existingItem={editingItem}
            defaultUrl={tabOrigin}
            onCancel={() => setRightMode(editingItem ? 'detail' : 'empty')}
            onSaved={(id) => {
              setSelectedId(id);
              setEditingItem(null);
              setRightMode('detail');
              setNotice('Saved locally.');
              void loadState();
            }}
          />
        ) : rightMode === 'detail' && selectedId ? (
          <UniversalItemPane
            itemId={selectedId}
            isCurrentSite={currentMatchIds.has(selectedId)}
            showBack
            onBack={() => {
              setSelectedId(null);
              setRightMode('empty');
            }}
            onFill={(id) => void handleFillTab(id)}
            onEdit={(rec) => {
              setEditingItem(rec);
              setRightMode('form');
            }}
            onChanged={() => void loadState()}
            onDeleted={() => {
              setSelectedId(null);
              setRightMode('empty');
              setNotice('Item deleted.');
              void loadState();
            }}
          />
        ) : (
          <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ position: 'sticky', top: 0, background: 'var(--bg)', paddingBottom: 4, zIndex: 2, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
                <input
                  ref={searchInputRef}
                  className="ext-input"
                  style={{ paddingLeft: 32 }}
                  value={query}
                  onChange={(e) => {
                    const q = e.target.value;
                    setQuery(q);
                    void loadList(q, category, sortMode, PAGE_SIZE);
                  }}
                  placeholder="Search logins, banks, cards… (/)"
                />
              </div>

              <div ref={popupPill.containerRef} className="ext-pill-row sliding-pill-track" role="tablist" aria-label="Vault categories">
                <div className="sliding-pill-thumb" style={popupPill.thumbStyle} aria-hidden="true" />
                {POPUP_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    ref={popupPill.registerItem(pill.id)}
                    type="button"
                    role="tab"
                    aria-selected={category === pill.id}
                    className={`ext-pill${category === pill.id ? ' active' : ''}`}
                    onClick={() => handleCategoryChange(pill.id)}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {!query && category === 'all' && matches.length > 0 && (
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
                    onSelect={openItemDetail}
                    onFill={(id) => void handleFillTab(id)}
                    onCopyUser={(id) => void handleCopyUser(id)}
                    onCopyPass={(id) => void handleCopyPass(id)}
                    onCopyTotp={(id) => void handleCopyTotp(id)}
                  />
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="ext-section-hdr">
                <span>{query ? 'Search Results' : category === 'all' ? 'Pinned & Recently Used' : category.toUpperCase()}</span>
                <span>{matchCount}</span>
              </div>
              {items.length === 0 ? (
                <div className="vault-panel" style={{ padding: 16, textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
                  No matching items.
                </div>
              ) : (
                items.map(renderUniversalRow)
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Navigation with Sliding Pill */}
      <nav ref={bottomNavPill.containerRef} className="ext-bottom-nav sliding-pill-track nav-track" aria-label="Primary navigation">
        <div className="sliding-pill-thumb" style={bottomNavPill.thumbStyle} aria-hidden="true" />
        {(
          [
            { id: 'vault', label: 'Vault', icon: Shield },
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'generator', label: 'Generator', icon: Wand2 },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            ref={bottomNavPill.registerItem(id)}
            type="button"
            className={`ext-nav-btn${popupTab === id ? ' active' : ''}`}
            onClick={() => {
              setPopupTab(id);
              if (id === 'vault') {
                setRightMode('empty');
                setSelectedId(null);
              }
            }}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
