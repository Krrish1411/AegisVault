import * as React from 'react';
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute, RootRedirect } from './routes/ProtectedRoute';
import { RouteErrorBoundary } from '@/ui/primitives/RouteErrorBoundary';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

const loadWelcome = () => import('@/features/onboarding/WelcomeScreen');
const loadUnlock = () => import('@/features/unlock/UnlockScreen');
const loadDashboard = () => import('@/features/dashboard/DashboardScreen');
const loadPasswords = () => import('@/features/passwords/PasswordsScreen');
const loadGenerator = () => import('@/features/generator/GeneratorScreen');
const loadBanking = () => import('@/features/banking/BankingScreen');
const loadCards = () => import('@/features/cards/CardsScreen');
const loadIdentity = () => import('@/features/identity/IdentityScreen');
const loadDocuments = () => import('@/features/documents/DocumentsScreen');
const loadNotes = () => import('@/features/notes/NotesScreen');
const loadWallets = () => import('@/features/wallets/WalletsScreen');
const loadSecurityCenter = () => import('@/features/security-center/SecurityCenterScreen');
const loadSettings = () => import('@/features/settings/SettingsScreen');

const WelcomeScreen = React.lazy(() => loadWelcome().then((m) => ({ default: m.WelcomeScreen })));
const UnlockScreen = React.lazy(() => loadUnlock().then((m) => ({ default: m.UnlockScreen })));
const DashboardScreen = React.lazy(() => loadDashboard().then((m) => ({ default: m.DashboardScreen })));
const PasswordsScreen = React.lazy(() => loadPasswords().then((m) => ({ default: m.PasswordsScreen })));
const GeneratorScreen = React.lazy(() => loadGenerator().then((m) => ({ default: m.GeneratorScreen })));
const BankingScreen = React.lazy(() => loadBanking().then((m) => ({ default: m.BankingScreen })));
const CardsScreen = React.lazy(() => loadCards().then((m) => ({ default: m.CardsScreen })));
const IdentityScreen = React.lazy(() => loadIdentity().then((m) => ({ default: m.IdentityScreen })));
const DocumentsScreen = React.lazy(() => loadDocuments().then((m) => ({ default: m.DocumentsScreen })));
const NotesScreen = React.lazy(() => loadNotes().then((m) => ({ default: m.NotesScreen })));
const WalletsScreen = React.lazy(() => loadWallets().then((m) => ({ default: m.WalletsScreen })));
const SecurityCenterScreen = React.lazy(() =>
  loadSecurityCenter().then((m) => ({ default: m.SecurityCenterScreen }))
);
const SettingsScreen = React.lazy(() => loadSettings().then((m) => ({ default: m.SettingsScreen })));

const ROUTE_PRELOADERS: Record<string, () => Promise<unknown>> = {
  '/dashboard': loadDashboard,
  '/passwords': loadPasswords,
  '/generator': loadGenerator,
  '/banking': loadBanking,
  '/cards': loadCards,
  '/identity': loadIdentity,
  '/documents': loadDocuments,
  '/notes': loadNotes,
  '/wallets': loadWallets,
  '/security-center': loadSecurityCenter,
  '/settings': loadSettings,
};

const preloadedRoutes = new Set<string>();

export function preloadRoute(path: string): void {
  if (preloadedRoutes.has(path)) return;
  const loader = ROUTE_PRELOADERS[path];
  if (!loader) return;
  preloadedRoutes.add(path);
  void loader().catch(() => {
    preloadedRoutes.delete(path);
  });
}

let allVaultRoutesPreloaded = false;
export function preloadAllVaultRoutes(): void {
  if (allVaultRoutesPreloaded || typeof window === 'undefined') return;
  allVaultRoutesPreloaded = true;
  const run = () => {
    for (const path of Object.keys(ROUTE_PRELOADERS)) {
      preloadRoute(path);
    }
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 600 });
  } else {
    setTimeout(run, 100);
  }
}

function withSuspense(node: React.ReactNode): React.ReactElement {
  return <React.Suspense fallback={<RouteLoadingFallback />}>{node}</React.Suspense>;
}

function withVaultSuspense(node: React.ReactNode): React.ReactElement {
  return <React.Suspense fallback={null}>{node}</React.Suspense>;
}

const routes = [
  {
    path: '/',
      element: <RootRedirect />,
      errorElement: <RouteErrorBoundary />,
    },
    {
      path: '/welcome',
      element: withSuspense(<WelcomeScreen />),
      errorElement: <RouteErrorBoundary />,
    },
    {
      path: '/unlock',
      element: withSuspense(<UnlockScreen />),
      errorElement: <RouteErrorBoundary />,
    },
    {
      path: '/',
      element: <ProtectedRoute />,
      errorElement: <RouteErrorBoundary />,
      children: [
        {
          path: 'dashboard',
          element: withVaultSuspense(<DashboardScreen />),
        },
        {
          path: 'passwords',
          element: withVaultSuspense(<PasswordsScreen />),
        },
        {
          path: 'generator',
          element: withVaultSuspense(<GeneratorScreen />),
        },
        {
          path: 'banking',
          element: withVaultSuspense(<BankingScreen />),
        },
        {
          path: 'cards',
          element: withVaultSuspense(<CardsScreen />),
        },
        {
          path: 'identity',
          element: withVaultSuspense(<IdentityScreen />),
        },
        {
          path: 'documents',
          element: withVaultSuspense(<DocumentsScreen />),
        },
        {
          path: 'notes',
          element: withVaultSuspense(<NotesScreen />),
        },
        {
          path: 'wallets',
          element: withVaultSuspense(<WalletsScreen />),
        },
        {
          path: 'security-center',
          element: withVaultSuspense(<SecurityCenterScreen />),
        },
        {
          path: 'settings',
          element: withVaultSuspense(<SettingsScreen />),
        },
      ],
    },
    {
      path: '*',
      element: <Navigate to="/" replace />,
    },
];

const isNativeRuntime =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'tauri:' ||
    window.location.protocol === 'file:' ||
    '__TAURI_INTERNALS__' in window ||
    'Capacitor' in window);

const rawBase = import.meta.env.BASE_URL;
const normalizedBasename =
  !rawBase || rawBase === './' || rawBase === '.' ? '/' : rawBase;

export const router = isNativeRuntime
  ? createHashRouter(routes)
  : createBrowserRouter(routes, {
      basename: normalizedBasename,
    });
