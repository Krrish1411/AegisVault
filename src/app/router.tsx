import * as React from 'react';
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute, RootRedirect } from './routes/ProtectedRoute';
import { RouteErrorBoundary } from '@/ui/primitives/RouteErrorBoundary';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

const screenLoaders = {
  '/dashboard': () => import('@/features/dashboard/DashboardScreen'),
  '/passwords': () => import('@/features/passwords/PasswordsScreen'),
  '/generator': () => import('@/features/generator/GeneratorScreen'),
  '/banking': () => import('@/features/banking/BankingScreen'),
  '/cards': () => import('@/features/cards/CardsScreen'),
  '/identity': () => import('@/features/identity/IdentityScreen'),
  '/documents': () => import('@/features/documents/DocumentsScreen'),
  '/notes': () => import('@/features/notes/NotesScreen'),
  '/wallets': () => import('@/features/wallets/WalletsScreen'),
  '/security-center': () => import('@/features/security-center/SecurityCenterScreen'),
  '/settings': () => import('@/features/settings/SettingsScreen'),
} as const;

const DashboardScreen = React.lazy(() => screenLoaders['/dashboard']().then((m) => ({ default: m.DashboardScreen })));
const PasswordsScreen = React.lazy(() => screenLoaders['/passwords']().then((m) => ({ default: m.PasswordsScreen })));
const GeneratorScreen = React.lazy(() => screenLoaders['/generator']().then((m) => ({ default: m.GeneratorScreen })));
const BankingScreen = React.lazy(() => screenLoaders['/banking']().then((m) => ({ default: m.BankingScreen })));
const CardsScreen = React.lazy(() => screenLoaders['/cards']().then((m) => ({ default: m.CardsScreen })));
const IdentityScreen = React.lazy(() => screenLoaders['/identity']().then((m) => ({ default: m.IdentityScreen })));
const DocumentsScreen = React.lazy(() => screenLoaders['/documents']().then((m) => ({ default: m.DocumentsScreen })));
const NotesScreen = React.lazy(() => screenLoaders['/notes']().then((m) => ({ default: m.NotesScreen })));
const WalletsScreen = React.lazy(() => screenLoaders['/wallets']().then((m) => ({ default: m.WalletsScreen })));
const SecurityCenterScreen = React.lazy(() => screenLoaders['/security-center']().then((m) => ({ default: m.SecurityCenterScreen })));
const SettingsScreen = React.lazy(() => screenLoaders['/settings']().then((m) => ({ default: m.SettingsScreen })));

export function preloadVaultScreens(): Promise<void> {
  return Promise.all([
    screenLoaders['/dashboard'](),
    screenLoaders['/passwords'](),
  ]).then(() => undefined);
}

const loadWelcome = () => import('@/features/onboarding/WelcomeScreen');
const loadUnlock = () => import('@/features/unlock/UnlockScreen');

const WelcomeScreen = React.lazy(() => loadWelcome().then((m) => ({ default: m.WelcomeScreen })));
const UnlockScreen = React.lazy(() => loadUnlock().then((m) => ({ default: m.UnlockScreen })));

export function preloadRoute(path: string): void {
  const key = path as keyof typeof screenLoaders;
  const loader = screenLoaders[key];
  if (loader) {
    void loader();
    return;
  }
  void preloadVaultScreens();
}

export function preloadAllVaultRoutes(): void {
  void Promise.all(Object.values(screenLoaders).map((loader) => loader()));
}

function withSuspense(node: React.ReactNode): React.ReactElement {
  return <React.Suspense fallback={<RouteLoadingFallback />}>{node}</React.Suspense>;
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
          element: withSuspense(<DashboardScreen />),
        },
        {
          path: 'passwords',
          element: withSuspense(<PasswordsScreen />),
        },
        {
          path: 'generator',
          element: withSuspense(<GeneratorScreen />),
        },
        {
          path: 'banking',
          element: withSuspense(<BankingScreen />),
        },
        {
          path: 'cards',
          element: withSuspense(<CardsScreen />),
        },
        {
          path: 'identity',
          element: withSuspense(<IdentityScreen />),
        },
        {
          path: 'documents',
          element: withSuspense(<DocumentsScreen />),
        },
        {
          path: 'notes',
          element: withSuspense(<NotesScreen />),
        },
        {
          path: 'wallets',
          element: withSuspense(<WalletsScreen />),
        },
        {
          path: 'security-center',
          element: withSuspense(<SecurityCenterScreen />),
        },
        {
          path: 'settings',
          element: withSuspense(<SettingsScreen />),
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
