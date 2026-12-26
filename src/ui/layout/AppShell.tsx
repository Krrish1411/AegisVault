import * as React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { preloadVaultScreens, preloadRoute } from '@/app/router';
import {
  Shield,
  Key,
  CreditCard,
  Building2,
  FileText,
  UserCheck,
  ShieldAlert,
  Sparkles,
  Settings,
  Lock,
  Menu,
  X,
  Search,
  Wallet,
  Keyboard,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { ToastContainer } from '@/ui/primitives/Toast';
import { CommandPalette } from '@/ui/navigation/CommandPalette';
import { MobileBottomNav } from '@/ui/layout/MobileBottomNav';
import { VaultSwitcher } from '@/ui/navigation/VaultSwitcher';
import { ThemeSelector } from '@/ui/navigation/ThemeSelector';
import { OpenItemSheet } from '@/ui/navigation/OpenItemSheet';
import { TrashModal } from '@/features/trash/TrashModal';
import { useMediaQuery } from '@/lib/ui/useMediaQuery';
import { KeyboardShortcutsModal } from '@/features/shortcuts/KeyboardShortcutsModal';
import { CapturedCredentialsBanner } from '@/features/autofill/CapturedCredentialsBanner';
import { getShortcuts, matchesShortcut } from '@/domain/shortcuts/shortcutEngine';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { getPlatformCapabilities } from '@/lib/platform/capabilities';
import { CURRENT_APP_VERSION } from '@/lib/updates/githubNoticeService';
import { useSessionStore } from '@/state/sessionStore';
import { useUiStore } from '@/state/uiStore';
import { appVaultService } from '@/application/services/AppVaultService';
import { cn } from '@/lib/utils';

const EVERYDAY_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: <Shield className="h-4 w-4" /> },
  { to: '/passwords', label: 'Passwords', icon: <Key className="h-4 w-4" /> },
  { to: '/banking', label: 'Banking', icon: <Building2 className="h-4 w-4" /> },
  { to: '/cards', label: 'Cards', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
] as const;

const ADVANCED_NAV_ITEMS = [
  { to: '/generator', label: 'Generator', icon: <Sparkles className="h-4 w-4" /> },
  { to: '/notes', label: 'Secure Notes', icon: <FileText className="h-4 w-4" /> },
  { to: '/identity', label: 'Identities', icon: <UserCheck className="h-4 w-4" /> },
  { to: '/documents', label: 'Documents', icon: <FileText className="h-4 w-4" /> },
  { to: '/wallets', label: 'Crypto Wallets', icon: <Wallet className="h-4 w-4" /> },
  { to: '/security-center', label: 'Security Center', icon: <ShieldAlert className="h-4 w-4" /> },
] as const;

const ADVANCED_ROUTE_PATHS = new Set<string>(ADVANCED_NAV_ITEMS.map((i) => i.to));

const AnimatedVaultContent = React.memo(function AnimatedVaultContent({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const mainScrollRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if (typeof mainScrollRef.current?.scrollTo === 'function') {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname]);

  return (
    <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto page-bg focus:outline-none custom-scrollbar">
      <div
        className="w-full px-3 sm:px-6 lg:px-8 pt-4 sm:pt-5 lg:pb-6 min-h-full flex flex-col"
        style={{ paddingBottom: 'calc(5.25rem + var(--safe-bottom, 0px))' }}
      >
        <div className="flex-1 flex flex-col min-h-0">
          {children || <Outlet />}
        </div>
      </div>
    </main>
  );
});

export interface AppShellProps {
  children?: React.ReactNode;
}

const SidebarNav = React.memo(function SidebarNav({
  onNavigate,
}: {
  onNavigate: (to: string) => void;
}) {
  // The router's own path, because window.location is still the old page while it renders
  const { pathname } = useLocation();
  const simpleNavMode = useUiStore((state) => state.simpleNavMode);
  const setSimpleNavMode = useUiStore((state) => state.setSimpleNavMode);
  const isOnAdvancedRoute = ADVANCED_ROUTE_PATHS.has(pathname);
  const [moreExpanded, setMoreExpanded] = React.useState(isOnAdvancedRoute);
  const navRef = React.useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = React.useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });

  React.useEffect(() => {
    if (isOnAdvancedRoute) {
      setMoreExpanded(true);
    }
  }, [isOnAdvancedRoute]);

  const showAdvanced = !simpleNavMode || moreExpanded;

  React.useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeLink = nav.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!activeLink) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    const top = linkRect.top - navRect.top + nav.scrollTop;
    const height = linkRect.height;
    setIndicator({ top, height, visible: true });
  }, [pathname, showAdvanced]);

  const renderNavLink = (item: (typeof EVERYDAY_NAV_ITEMS)[number] | (typeof ADVANCED_NAV_ITEMS)[number]) => (
    <NavLink
      key={item.to}
      to={item.to}
      onMouseEnter={() => preloadRoute(item.to)}
      onFocus={() => preloadRoute(item.to)}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(item.to);
      }}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-xl px-3 min-h-[42px] lg:min-h-[38px] py-2 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]',
          isActive
            ? 'bg-accent/15 text-accent font-bold border border-accent/25 shadow-xs'
            : 'text-ink/75 hover:bg-moss hover:text-ink'
        )
      }
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <nav ref={navRef} className="relative space-y-3 overflow-y-auto custom-scrollbar flex-1 px-1.5 pb-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 w-[3px] rounded-full bg-accent transition-[transform,height,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          style={{
            transform: `translate3d(0, ${indicator.top}px, 0)`,
            height: `${indicator.height}px`,
            opacity: indicator.visible ? 1 : 0,
          }}
        />
        <div className="space-y-1">
          <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink/45">
            Vault
          </div>
          {EVERYDAY_NAV_ITEMS.map(renderNavLink)}
        </div>

        <div className="space-y-1">
          {simpleNavMode ? (
            <button
              type="button"
              onClick={() => setMoreExpanded((prev) => !prev)}
              aria-expanded={moreExpanded}
              className="w-full flex items-center justify-between rounded-xl px-3 min-h-[42px] lg:min-h-[36px] py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/55 hover:bg-moss hover:text-ink transition-colors"
            >
              <span>More Vault Tools ({ADVANCED_NAV_ITEMS.length})</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none',
                  moreExpanded && 'rotate-180'
                )}
              />
            </button>
          ) : (
            <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink/45">
              All Tools
            </div>
          )}
          {showAdvanced && <div className="space-y-1">{ADVANCED_NAV_ITEMS.map(renderNavLink)}</div>}
        </div>
      </nav>
      <div className="px-2 pb-2 pt-1 border-t border-line/60">
        <button
          type="button"
          onClick={() => setSimpleNavMode(!simpleNavMode)}
          className="w-full flex items-center justify-center rounded-lg px-3 min-h-[36px] text-xs font-medium text-ink/60 hover:text-ink hover:bg-moss transition-colors"
        >
          {simpleNavMode ? 'Show All Categories' : 'Simple View'}
        </button>
      </div>
    </div>
  );
});

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const isDesktop = useMediaQuery('(min-width: 1024px)', true);
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = React.useState(false);

  const status = useSessionStore((state) => state.status);
  const isDemoMode = useSessionStore((state) => state.isDemoMode);
  const addToast = useUiStore((state) => state.addToast);
  const caps = React.useMemo(() => getPlatformCapabilities(), []);

  React.useEffect(() => {
    if (status === 'unlocked') {
      void preloadVaultScreens();
    }
  }, [status]);

  React.useEffect(() => {
    webClipboard.setLateClearHandler((result) => {
      addToast(
        result === 'cleared_late'
          ? {
              title: 'Clipboard cleared just now',
              description: 'Your browser only allows this while AegisVault is in front, so the copy stayed until you came back.',
              variant: 'default',
              durationMs: 8000,
            }
          : {
              title: 'Your copied password may still be on the clipboard',
              description: 'Your browser blocked clearing it. Copy any other text to replace it.',
              variant: 'warning',
              durationMs: 12000,
            }
      );
    });
    return () => webClipboard.setLateClearHandler(null);
  }, [addToast]);

  const handleLock = React.useCallback(async () => {
    await appVaultService.lockVault();
    addToast({
      title: 'Vault locked',
      description: 'Your decrypted session data and keys have been cleared from memory.',
      variant: 'default',
    });
    navigate('/unlock');
  }, [addToast, navigate]);

  // Allow Android hardware Back button & Escape to close the mobile drawer
  React.useEffect(() => {
    const closeDrawer = () => setMobileMenuOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('aegis-close-mobile-menu', closeDrawer);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('aegis-close-mobile-menu', closeDrawer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Global Dynamic Keyboard Shortcuts Engine (Desktop & Web only)
  React.useEffect(() => {
    if (!caps.supportsKeyboardShortcuts) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const shortcuts = getShortcuts();
      for (const sc of shortcuts) {
        if (matchesShortcut(e, sc.currentKey)) {
          e.preventDefault();
          switch (sc.id) {
            case 'search':
              setCommandPaletteOpen((prev) => !prev);
              break;
            case 'lock':
              if (status === 'unlocked') {
                handleLock();
              }
              break;
            case 'generator':
              navigate('/generator');
              break;
            case 'shortcuts_help':
              setShortcutsModalOpen((prev) => !prev);
              break;
            case 'nav_dashboard':
              navigate('/dashboard');
              break;
            case 'nav_passwords':
              navigate('/passwords');
              break;
            case 'nav_banking':
              navigate('/banking');
              break;
            case 'nav_cards':
              navigate('/cards');
              break;
            case 'nav_identities':
              navigate('/identity');
              break;
            case 'nav_documents':
              navigate('/documents');
              break;
            case 'nav_notes':
              navigate('/notes');
              break;
            case 'nav_wallets':
              navigate('/wallets');
              break;
            case 'nav_settings':
              navigate('/settings');
              break;
          }
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, handleLock, navigate, caps.supportsKeyboardShortcuts]);

  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const vaultItemCount = React.useMemo(
    () => appVaultService.getDecryptedVault()?.items.filter((i) => !i.archived).length ?? 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vaultRevision]
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col page-bg text-ink overflow-hidden">
      {/* Executive Header */}
      <header className="flex min-h-14 safe-area-top shrink-0 items-center justify-between gap-2 max-w-full overflow-x-clip border-b border-line bg-card/90 px-2.5 sm:px-6 z-20 backdrop-blur-md">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 flex items-center justify-center rounded-xl text-ink/60 hover:text-ink hover:bg-moss"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <NavLink to="/dashboard" className="flex items-center gap-2.5 font-bold tracking-tight text-ink group min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent border border-accent/25 shadow-xs transition-transform group-hover:scale-105">
              <Shield className="h-4 w-4" />
            </div>
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight truncate">AegisVault</span>
          </NavLink>

          <span className="hidden sm:inline-flex ml-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25">
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Private / Offline</span>
            </span>
          </span>
        </div>

        {/* Search Command Palette Trigger */}
        <div className="hidden lg:flex items-center flex-1 max-w-md mx-8">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex h-10 w-full items-center justify-between rounded-xl border border-line bg-moss/70 hover:bg-moss px-3.5 text-[13px] text-ink/65 hover:text-ink hover:border-accent/40 transition-all shadow-xs cursor-pointer active:scale-[0.99]"
          >
            <span className="flex items-center gap-2 font-medium">
              <Search className="h-3.5 w-3.5 text-ink/45" />
              <span>{vaultItemCount > 0 ? `Search ${vaultItemCount} vault items…` : 'Search your vault…'}</span>
            </span>
            {caps.supportsKeyboardShortcuts && (
              <kbd className="rounded-lg border border-line bg-card px-1.5 py-0.5 text-[10px] font-mono text-ink/65 shadow-xs">
                ⌘K
              </kbd>
            )}
          </button>
        </div>

        {/* Right utility items */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Search your vault"
            className="lg:hidden flex min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl text-ink/60 hover:text-ink hover:bg-moss transition-colors cursor-pointer"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* Theme Palette & Dark Mode Selector */}
          <ThemeSelector />

          {/* Keyboard Shortcuts Guide (Desktop / Web only) */}
          {caps.supportsKeyboardShortcuts && (
            <button
              type="button"
              onClick={() => setShortcutsModalOpen(true)}
              aria-label="Keyboard Shortcuts"
              title="Keyboard Shortcuts (Press ? or Cmd+/)"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-ink/60 hover:text-ink hover:bg-moss transition-colors cursor-pointer"
            >
              <Keyboard className="h-4 w-4" />
            </button>
          )}

          {status === 'unlocked' && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleLock}
              aria-label="Lock Vault"
              className="gap-1.5 text-xs text-ink border-line hover:bg-moss h-8 px-2.5 sm:px-3 shrink-0 font-medium"
            >
              <Lock className="h-3.5 w-3.5 text-ink/50" />
              <span className="hidden sm:inline">Lock</span>
            </Button>
          )}
        </div>
      </header>

      {/* Captured Credentials Alert Banner (Android Autofill only) */}
      {caps.supportsAndroidAutofill && <CapturedCredentialsBanner />}

      {/* Persistent Demo Mode Warning Ribbon */}
      {isDemoMode && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-100 px-4 py-2 text-xs text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
        >
          <span className="font-medium">
            Demo Mode (RAM-only) — Nothing is saved on reload. Do not enter real passwords or bank PINs here.
          </span>
          <button
            type="button"
            onClick={async () => {
              await appVaultService.lockVault();
              navigate('/welcome');
            }}
            className="shrink-0 rounded-lg border border-amber-800/30 bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 dark:border-amber-400/45 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 transition-colors cursor-pointer"
          >
            Create My Real Vault →
          </button>
        </div>
      )}

      {/* Main Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Desktop Sidebar Navigation / Full-Height Solid Mobile Drawer */}
        <aside
          aria-label="Primary Navigation"
          inert={!isDesktop && !mobileMenuOpen}
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col justify-between border-r border-line bg-card p-3 transition-transform duration-200 ease-out lg:static lg:z-auto lg:w-64 lg:translate-x-0 lg:bg-card/90',
            mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          )}
          style={{
            paddingTop: 'max(0.75rem, var(--safe-top, 0px))',
            paddingBottom: 'max(0.75rem, var(--safe-bottom, 0px))',
          }}
        >
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* Mobile Drawer Header (hidden on desktop) */}
            <div className="flex lg:hidden items-center justify-between gap-2 pb-3 mb-3 border-b border-line shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent border border-accent/25">
                  <Shield className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-extrabold tracking-tight text-ink truncate">
                  AegisVault
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Navigation Menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-ink/65 hover:text-ink hover:bg-moss transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Vault Switcher (1Password/Proton Pass style) */}
            <div className="mb-3 shrink-0">
              <VaultSwitcher />
            </div>

            <SidebarNav
              onNavigate={(to) => {
                setMobileMenuOpen(false);
                React.startTransition(() => {
                  navigate(to);
                });
              }}
            />
          </div>

          <div className="border-t border-line pt-3 px-2 space-y-2 shrink-0">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink/50">
              <span>AegisVault v{CURRENT_APP_VERSION}</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Offline Safe</span>
            </div>
            <div className="flex items-center justify-between gap-1 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-ink/70">
                <span className="text-[11px]">Crafted by</span>
                <span className="font-extrabold tracking-wide text-accent bg-accent/10 px-2 py-0.5 rounded-md border border-accent/25 text-[11px] shadow-xs">
                  Krish Patel
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile menu backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Content View Area */}
        <AnimatedVaultContent>{children}</AnimatedVaultContent>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Global Interactive Command Palette */}
      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />

      <OpenItemSheet />
      <TrashModal />

      {/* Keyboard Shortcuts Cheat-sheet Modal */}
      <KeyboardShortcutsModal
        open={shortcutsModalOpen}
        onOpenChange={setShortcutsModalOpen}
      />

      {/* Global Toast Notifications */}
      <ToastContainer />
    </div>
  );
}
