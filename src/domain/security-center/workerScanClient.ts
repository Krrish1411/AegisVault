import { analyzeVaultHealth, type VaultSecurityReport } from './securityAnalyzer';
import type { DecryptedVaultDomain } from '@/domain/vault/types';
import type { SecurityScanWorkerMessage, SecurityScanWorkerResponse } from '@/workers/securityScan.worker';
import { generateSecureId } from '@/lib/security/ids';

const WORKER_SCAN_TIMEOUT_MS = 10_000;

let cachedRevision: number | null = null;
let cachedReport: VaultSecurityReport | null = null;

export function getCachedSecurityReport(revision: number): VaultSecurityReport | null {
  return cachedRevision === revision ? cachedReport : null;
}

export function setCachedSecurityReport(revision: number, report: VaultSecurityReport): void {
  cachedRevision = revision;
  cachedReport = report;
}

export function clearCachedSecurityReport(): void {
  cachedRevision = null;
  cachedReport = null;
}

export async function analyzeVaultHealthInWorker(
  domain: DecryptedVaultDomain
): Promise<VaultSecurityReport> {
  if (typeof Worker === 'undefined') {
    return analyzeVaultHealth(domain);
  }

  return new Promise<VaultSecurityReport>((resolve) => {
    let settled = false;
    let worker: Worker | null = null;

    const cleanup = () => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
    };

    const fallback = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(analyzeVaultHealth(domain));
    };

    const timer = setTimeout(fallback, WORKER_SCAN_TIMEOUT_MS);

    try {
      worker = new Worker(new URL('../../workers/securityScan.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      fallback();
      return;
    }

    const requestId = generateSecureId('scan');

    worker.onmessage = (event: MessageEvent<SecurityScanWorkerResponse>) => {
      if (settled || event.data.requestId !== requestId) return;
      if (event.data.success && event.data.report) {
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(event.data.report);
      } else {
        fallback();
      }
    };

    worker.onerror = fallback;

    const msg: SecurityScanWorkerMessage = {
      type: 'ANALYZE_REQUEST',
      requestId,
      domain,
    };

    worker.postMessage(msg);
  });
}
