import * as React from 'react';
import { useLocation } from 'react-router-dom';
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
} from '@/app/vaultScreens';

const VAULT_SCREEN_MAP: Record<string, React.ComponentType> = {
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

function normalizeVaultPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '') || '/dashboard';
  return trimmed in VAULT_SCREEN_MAP ? trimmed : '/dashboard';
}

export const VaultRouteCache = React.memo(function VaultRouteCache() {
  const { pathname } = useLocation();
  const activePath = normalizeVaultPath(pathname);
  const [visitedPaths, setVisitedPaths] = React.useState<string[]>(() => [activePath]);

  React.useEffect(() => {
    setVisitedPaths((prev) => (prev.includes(activePath) ? prev : [...prev, activePath]));
  }, [activePath]);

  return (
    <>
      {visitedPaths.map((routePath) => {
        const Screen = VAULT_SCREEN_MAP[routePath];
        if (!Screen) return null;
        const isActive = routePath === activePath;
        return (
          <div
            key={routePath}
            hidden={!isActive}
            aria-hidden={!isActive}
            className={isActive ? 'h-full anim-page-enter' : 'hidden'}
          >
            <Screen />
          </div>
        );
      })}
    </>
  );
});
