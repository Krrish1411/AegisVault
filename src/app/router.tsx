import * as React from 'react';
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute, RootRedirect } from './routes/ProtectedRoute';
import { RouteErrorBoundary } from '@/ui/primitives/RouteErrorBoundary';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

import {
  DashboardScreen,
  PasswordsScreen,
  GeneratorScreen,
  BankingScreen,
  CardsScreen,
  IdentityScreen,
  DocumentsScreen,
  NotesScreen,
  WalletsScreen,
  SecurityCenterScreen,
  SettingsScreen,
} from './vaultScreens';

export function preloadVaultScreens(): Promise<void> {
  return Promise.resolve();
}

const loadWelcome = () => import('@/features/onboarding/WelcomeScreen');
const loadUnlock = () => import('@/features/unlock/UnlockScreen');

const WelcomeScreen = React.lazy(() => loadWelcome().then((m) => ({ default: m.WelcomeScreen })));
const UnlockScreen = React.lazy(() => loadUnlock().then((m) => ({ default: m.UnlockScreen })));

export function preloadRoute(_path: string): void {
  void preloadVaultScreens();
}

export function preloadAllVaultRoutes(): void {
  void preloadVaultScreens();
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
          element: <DashboardScreen />,
        },
        {
          path: 'passwords',
          element: <PasswordsScreen />,
        },
        {
          path: 'generator',
          element: <GeneratorScreen />,
        },
        {
          path: 'banking',
          element: <BankingScreen />,
        },
        {
          path: 'cards',
          element: <CardsScreen />,
        },
        {
          path: 'identity',
          element: <IdentityScreen />,
        },
        {
          path: 'documents',
          element: <DocumentsScreen />,
        },
        {
          path: 'notes',
          element: <NotesScreen />,
        },
        {
          path: 'wallets',
          element: <WalletsScreen />,
        },
        {
          path: 'security-center',
          element: <SecurityCenterScreen />,
        },
        {
          path: 'settings',
          element: <SettingsScreen />,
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
