import * as React from 'react';
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute, RootRedirect } from './routes/ProtectedRoute';
import { RouteErrorBoundary } from '@/ui/primitives/RouteErrorBoundary';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

const WelcomeScreen = React.lazy(() =>
  import('@/features/onboarding/WelcomeScreen').then((m) => ({ default: m.WelcomeScreen }))
);
const UnlockScreen = React.lazy(() =>
  import('@/features/unlock/UnlockScreen').then((m) => ({ default: m.UnlockScreen }))
);
const DashboardScreen = React.lazy(() =>
  import('@/features/dashboard/DashboardScreen').then((m) => ({ default: m.DashboardScreen }))
);
const PasswordsScreen = React.lazy(() =>
  import('@/features/passwords/PasswordsScreen').then((m) => ({ default: m.PasswordsScreen }))
);
const GeneratorScreen = React.lazy(() =>
  import('@/features/generator/GeneratorScreen').then((m) => ({ default: m.GeneratorScreen }))
);
const BankingScreen = React.lazy(() =>
  import('@/features/banking/BankingScreen').then((m) => ({ default: m.BankingScreen }))
);
const CardsScreen = React.lazy(() =>
  import('@/features/cards/CardsScreen').then((m) => ({ default: m.CardsScreen }))
);
const IdentityScreen = React.lazy(() =>
  import('@/features/identity/IdentityScreen').then((m) => ({ default: m.IdentityScreen }))
);
const DocumentsScreen = React.lazy(() =>
  import('@/features/documents/DocumentsScreen').then((m) => ({ default: m.DocumentsScreen }))
);
const NotesScreen = React.lazy(() =>
  import('@/features/notes/NotesScreen').then((m) => ({ default: m.NotesScreen }))
);
const WalletsScreen = React.lazy(() =>
  import('@/features/wallets/WalletsScreen').then((m) => ({ default: m.WalletsScreen }))
);
const SecurityCenterScreen = React.lazy(() =>
  import('@/features/security-center/SecurityCenterScreen').then((m) => ({ default: m.SecurityCenterScreen }))
);
const SettingsScreen = React.lazy(() =>
  import('@/features/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);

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
