import { NetworkRestrictedError } from '../errors/VaultError';
import { logger } from '../logger';

/**
 * Network Policy and Guard for AegisVault.
 * Ensures that AegisVault adheres to offline-first principles.
 * Intercepts global fetch, XMLHttpRequest, and navigator.sendBeacon in browser environments.
 */

export interface NetworkGuardOptions {
  allowLocalhost?: boolean;
  strictBlock?: boolean;
  allowedDomains?: string[];
  onViolation?: (url: string) => void;
}

class NetworkGuard {
  private active = false;
  private violations: string[] = [];
  private dynamicSyncDomains: string[] = [];
  private originalFetch: typeof window.fetch | null = null;
  private originalXhrOpen: typeof XMLHttpRequest.prototype.open | null = null;
  private originalSendBeacon: ((url: string | URL, data?: BodyInit | null) => boolean) | null = null;
  private options: NetworkGuardOptions = {
    allowLocalhost: true,
    strictBlock: true,
  };

  /**
   * Installs interceptors on global fetch, XMLHttpRequest, and sendBeacon if in browser environment.
   */
  install(options?: NetworkGuardOptions): void {
    if (this.active) return;
    this.options = { ...this.options, ...options };
    this.violations = [];

    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      this.originalFetch = window.fetch.bind(window);

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const urlString = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

        if (this.isUrlAllowed(urlString)) {
          return this.originalFetch!(input, init);
        }

        this.recordViolation(urlString, 'fetch_intercept');

        if (this.options.strictBlock) {
          throw new NetworkRestrictedError(urlString);
        }

        logger.warn(`Network call permitted but logged in non-strict mode: ${urlString}`, {
          component: 'NetworkGuard',
        });
        return this.originalFetch!(input, init);
      };
    }

    if (typeof XMLHttpRequest !== 'undefined' && typeof XMLHttpRequest.prototype.open === 'function') {
      this.originalXhrOpen = XMLHttpRequest.prototype.open;
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      const guard = this;
      const origOpen = this.originalXhrOpen;

      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        asyncFlag: boolean = true,
        username?: string | null,
        password?: string | null
      ) {
        const urlString = typeof url === 'string' ? url : url.toString();
        if (!guard.isUrlAllowed(urlString)) {
          guard.recordViolation(urlString, 'xhr_intercept');
          if (guard.options.strictBlock) {
            throw new NetworkRestrictedError(urlString);
          }
        }
        return origOpen.call(this, method, url, asyncFlag, username ?? null, password ?? null);
      };
    }

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      this.originalSendBeacon = navigator.sendBeacon.bind(navigator);
      const origBeacon = this.originalSendBeacon;

      navigator.sendBeacon = (url: string | URL, data?: BodyInit | null): boolean => {
        const urlString = typeof url === 'string' ? url : url.toString();
        if (!this.isUrlAllowed(urlString)) {
          this.recordViolation(urlString, 'beacon_intercept');
          if (this.options.strictBlock) {
            throw new NetworkRestrictedError(urlString);
          }
        }
        return origBeacon(url, data);
      };
    }

    this.active = true;
    logger.info('Network guard initialized (offline policy active)', { component: 'NetworkGuard' });
  }

  /**
   * Uninstalls network guard interceptors and restores originals.
   */
  uninstall(): void {
    if (!this.active) return;
    if (typeof window !== 'undefined' && this.originalFetch) {
      window.fetch = this.originalFetch;
      this.originalFetch = null;
    }
    if (typeof XMLHttpRequest !== 'undefined' && this.originalXhrOpen) {
      XMLHttpRequest.prototype.open = this.originalXhrOpen;
      this.originalXhrOpen = null;
    }
    if (typeof navigator !== 'undefined' && this.originalSendBeacon) {
      navigator.sendBeacon = this.originalSendBeacon;
      this.originalSendBeacon = null;
    }
    this.active = false;
  }

  private isUrlAllowed(url: string): boolean {
    if (url.startsWith('blob:') || url.startsWith('data:')) {
      return true;
    }

    try {
      const base =
        typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
          ? window.location.origin
          : 'http://localhost';
      const parsed = new URL(url, base);

      // Same-origin verification
      if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
        if (parsed.origin === window.location.origin) {
          return true;
        }
      } else if (url.startsWith('/') && !url.startsWith('//')) {
        return true;
      }

      // Explicit domain whitelist check
      if (this.options.allowedDomains?.length) {
        const host = parsed.hostname.toLowerCase();
        if (
          this.options.allowedDomains.some(
            (d) => host === d.toLowerCase() || host.endsWith('.' + d.toLowerCase())
          )
        ) {
          return true;
        }
      }

      // Dynamic user-opted-in BYO Sync domain whitelist (only active while sync is enabled)
      if (this.dynamicSyncDomains.length > 0) {
        const host = parsed.hostname.toLowerCase();
        if (
          this.dynamicSyncDomains.some(
            (d) => host === d.toLowerCase() || host.endsWith('.' + d.toLowerCase())
          )
        ) {
          return true;
        }
      }

      // Localhost checks (strict hostname matching, immune to substring trickery)
      if (this.options.allowLocalhost) {
        const host = parsed.hostname.toLowerCase();
        if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
          return true;
        }
      }
    } catch {
      return false;
    }

    return false;
  }

  private recordViolation(url: string, operation: string): void {
    this.violations.push(url);
    logger.error(`Accidental network request blocked: ${url}`, undefined, {
      component: 'NetworkGuard',
      operation,
    });
    this.options.onViolation?.(url);
  }

  getViolations(): readonly string[] {
    return [...this.violations];
  }

  clearViolations(): void {
    this.violations = [];
  }

  hasViolations(): boolean {
    return this.violations.length > 0;
  }

  /**
   * Dynamically allowlists user-configured BYO Sync domains ONLY while sync is enabled.
   */
  setSyncAllowedDomains(domains: string[]): void {
    this.dynamicSyncDomains = domains
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0);
  }

  clearSyncAllowedDomains(): void {
    this.dynamicSyncDomains = [];
  }

  getSyncAllowedDomains(): readonly string[] {
    return [...this.dynamicSyncDomains];
  }
}

export const networkGuard = new NetworkGuard();
