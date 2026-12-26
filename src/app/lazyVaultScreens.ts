import * as React from 'react';

export const screenLoaders = {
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

export type VaultScreenPath = keyof typeof screenLoaders;

export const DashboardScreen = React.lazy(() =>
  screenLoaders['/dashboard']().then((m) => ({ default: m.DashboardScreen }))
);
export const PasswordsScreen = React.lazy(() =>
  screenLoaders['/passwords']().then((m) => ({ default: m.PasswordsScreen }))
);
export const GeneratorScreen = React.lazy(() =>
  screenLoaders['/generator']().then((m) => ({ default: m.GeneratorScreen }))
);
export const BankingScreen = React.lazy(() =>
  screenLoaders['/banking']().then((m) => ({ default: m.BankingScreen }))
);
export const CardsScreen = React.lazy(() =>
  screenLoaders['/cards']().then((m) => ({ default: m.CardsScreen }))
);
export const IdentityScreen = React.lazy(() =>
  screenLoaders['/identity']().then((m) => ({ default: m.IdentityScreen }))
);
export const DocumentsScreen = React.lazy(() =>
  screenLoaders['/documents']().then((m) => ({ default: m.DocumentsScreen }))
);
export const NotesScreen = React.lazy(() =>
  screenLoaders['/notes']().then((m) => ({ default: m.NotesScreen }))
);
export const WalletsScreen = React.lazy(() =>
  screenLoaders['/wallets']().then((m) => ({ default: m.WalletsScreen }))
);
export const SecurityCenterScreen = React.lazy(() =>
  screenLoaders['/security-center']().then((m) => ({ default: m.SecurityCenterScreen }))
);
export const SettingsScreen = React.lazy(() =>
  screenLoaders['/settings']().then((m) => ({ default: m.SettingsScreen }))
);

export const VAULT_SCREEN_MAP: Record<VaultScreenPath, React.LazyExoticComponent<React.ComponentType>> = {
  '/dashboard': DashboardScreen,
  '/passwords': PasswordsScreen,
  '/generator': GeneratorScreen,
  '/banking': BankingScreen,
  '/cards': CardsScreen,
  '/identity': IdentityScreen,
  '/documents': DocumentsScreen,
  '/notes': NotesScreen,
  '/wallets': WalletsScreen,
  '/security-center': SecurityCenterScreen,
  '/settings': SettingsScreen,
};
