import { analyzeVaultHealth, type VaultSecurityReport } from '@/domain/security-center/securityAnalyzer';
import { isCommonPassword } from '@/domain/security-center/commonPasswords';
import type { DecryptedVaultDomain } from '@/domain/vault/types';

export interface SanitizedScanItem {
  readonly id: string;
  readonly title: string;
  readonly password: string;
  readonly updatedAt: string;
  readonly hasTotp: boolean;
}

export interface SanitizedScanResult {
  readonly score: number;
  readonly weakIds: string[];
  readonly reusedGroups: string[][];
  readonly oldIds: string[];
}

export type SecurityScanWorkerMessage =
  | {
      type: 'ANALYZE_REQUEST';
      requestId: string;
      domain: DecryptedVaultDomain;
    }
  | {
      type: 'ANALYZE_SUMMARIES_REQUEST';
      requestId: string;
      items: SanitizedScanItem[];
    };

export type SecurityScanWorkerResponse =
  | {
      type: 'ANALYZE_RESPONSE';
      requestId: string;
      success: boolean;
      report?: VaultSecurityReport;
      summaryResult?: SanitizedScanResult;
      error?: string;
    };

export function analyzeSanitizedSummaries(items: readonly SanitizedScanItem[]): SanitizedScanResult {
  const weakIds: string[] = [];
  const oldIds: string[] = [];
  const passwordMap = new Map<string, string[]>();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  for (const item of items) {
    if (!item.password) continue;

    if (item.password.length < 12 || isCommonPassword(item.password)) {
      weakIds.push(item.id);
    }

    const updatedMs = new Date(item.updatedAt).getTime();
    if (!Number.isNaN(updatedMs) && now - updatedMs > ninetyDaysMs) {
      oldIds.push(item.id);
    }

    const group = passwordMap.get(item.password) ?? [];
    group.push(item.id);
    passwordMap.set(item.password, group);
  }

  const reusedGroups = Array.from(passwordMap.values()).filter((g) => g.length > 1);
  const total = Math.max(1, items.length);
  const penalty = weakIds.length * 12 + reusedGroups.length * 10 + oldIds.length * 4;
  const score = Math.max(0, Math.min(100, Math.round(100 - (penalty / total) * 3)));

  return { score, weakIds, reusedGroups, oldIds };
}

self.onmessage = (event: MessageEvent<SecurityScanWorkerMessage>) => {
  const req = event.data;
  try {
    if (req.type === 'ANALYZE_REQUEST') {
      const report = analyzeVaultHealth(req.domain);
      const response: SecurityScanWorkerResponse = {
        type: 'ANALYZE_RESPONSE',
        requestId: req.requestId,
        success: true,
        report,
      };
      self.postMessage(response);
    } else if (req.type === 'ANALYZE_SUMMARIES_REQUEST') {
      const summaryResult = analyzeSanitizedSummaries(req.items);
      const response: SecurityScanWorkerResponse = {
        type: 'ANALYZE_RESPONSE',
        requestId: req.requestId,
        success: true,
        summaryResult,
      };
      self.postMessage(response);
    }
  } catch (err) {
    const response: SecurityScanWorkerResponse = {
      type: 'ANALYZE_RESPONSE',
      requestId: req.requestId,
      success: false,
      error: err instanceof Error ? err.message : 'Security scan worker failed',
    };
    self.postMessage(response);
  }
};
