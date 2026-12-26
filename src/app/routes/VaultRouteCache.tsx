import * as React from 'react';
import { useLocation } from 'react-router-dom';
import { VAULT_SCREEN_MAP, type VaultScreenPath } from '@/app/lazyVaultScreens';
import { RouteLoadingFallback } from '@/ui/primitives/RouteLoadingFallback';

function normalizeVaultPath(pathname: string): VaultScreenPath {
  const trimmed = pathname.replace(/\/+$/, '') || '/dashboard';
  return trimmed in VAULT_SCREEN_MAP ? (trimmed as VaultScreenPath) : '/dashboard';
}

export const VaultRouteCache = React.memo(function VaultRouteCache() {
  const { pathname } = useLocation();
  const activePath = normalizeVaultPath(pathname);
  const [visitedPaths, setVisitedPaths] = React.useState<VaultScreenPath[]>(() => [activePath]);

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
            <React.Suspense fallback={<RouteLoadingFallback />}>
              <Screen />
            </React.Suspense>
          </div>
        );
      })}
    </>
  );
});
