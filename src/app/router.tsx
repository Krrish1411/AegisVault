import * as React from 'react';
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute, RootRedirect } from './routes/ProtectedRoute';
import { RouteErrorBoundary } from '@/ui/primitives/RouteErrorBoundary';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

let vaultScreensPromise: Promise<typeof import('./vaultScreens')> | null = null;

export function preloadVaultScreens(): Promise<typeof import('./vaultScreens')> {
  if (!vaultScreensPromise) {
    vaultScreensPromise = import('./vaultScreens').catch((err) => {
      vaultScreensPromise = null;
      throw err;
    });
  }
  return vaultScreensPromise;
}

const loadWelcome = () => import('@/features/onboarding/WelcomeScreen');
const loadUnlock = () => import('@/features/unlock/UnlockScreen');

const WelcomeScreen = React.lazy(() => loadWelcome().then((m) => ({ default: m.WelcomeScreen })));
const UnlockScreen = React.lazy(() => loadUnlock().then((m) => ({ default: m.UnlockScreen })));
const DashboardScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.DashboardScreen })));
const PasswordsScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.PasswordsScreen })));
const GeneratorScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.GeneratorScreen })));
const BankingScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.BankingScreen })));
const CardsScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.CardsScreen })));
const IdentityScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.IdentityScreen })));
const DocumentsScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.DocumentsScreen })));
const NotesScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.NotesScreen })));
const WalletsScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.WalletsScreen })));
const SecurityCenterScreen = React.lazy(() =>
  preloadVaultScreens().then((m) => ({ default: m.SecurityCenterScreen }))
);
const SettingsScreen = React.lazy(() => preloadVaultScreens().then((m) => ({ default: m.SettingsScreen })));

export function preloadRoute(_path: string): void {
  void preloadVaultScreens();
}

export function preloadAllVaultRoutes(): void {
  void preloadVaultScreens();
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
