import { Shield } from 'lucide-react';

export function RouteLoadingFallback() {
  return (
    <div
      className="min-h-[60dvh] w-full flex flex-col items-center justify-center p-6 gap-3 bg-background text-ink"
      aria-busy="true"
      aria-label="Preparing Vault"
    >
      <div className="vault-panel flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent animate-pulse">
        <Shield className="h-6 w-6" />
      </div>
      <p className="text-xs font-mono text-text-secondary tracking-wide">
        Preparing Vault…
      </p>
    </div>
  );
}
