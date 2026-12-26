import {
  detectExternalFormat,
  importExternalPasswordFile,
} from '@aegis/domain/migration/externalImporters';
import type {
  DecryptedVaultDomain,
  LoginPayload,
  VaultFolder,
  VaultItemEnvelope,
  VaultItemType,
} from '@aegis/domain/vault/types';
import { sha256Hex } from '../clipboardHash';

export async function buildHealthSummary(
  domain: DecryptedVaultDomain,
  loginTypes: ReadonlySet<string>
) {
  const logins = domain.items.filter((i) => !i.archived && loginTypes.has(i.type));
  const weakIds: string[] = [];
  const oldPasswordIds: string[] = [];
  const pwBuckets = new Map<string, string[]>();
  const itemsById: Record<
    string,
    { id: string; title: string; subtitle: string; type: VaultItemType; updatedAt: string }
  > = {};
  let missingTotpCount = 0;
  const oldCutoffMs = Date.now() - 180 * 24 * 60 * 60 * 1000;

  for (const item of logins) {
    const p = (item.payload ?? {}) as Partial<LoginPayload>;
    const pw = p.password ?? '';
    itemsById[item.id] = {
      id: item.id,
      title: item.title,
      subtitle: p.username || p.urls?.[0] || 'No username',
      type: item.type,
      updatedAt: item.updatedAt,
    };
    if (!p.totpSecret) missingTotpCount++;
    const hasUpper = /[A-Z]/.test(pw);
    const hasLower = /[a-z]/.test(pw);
    const hasNum = /[0-9]/.test(pw);
    const hasSym = /[^A-Za-z0-9]/.test(pw);
    const classes = [hasUpper, hasLower, hasNum, hasSym].filter(Boolean).length;
    if (pw.length > 0 && (pw.length < 12 || (pw.length < 16 && classes < 3))) {
      weakIds.push(item.id);
    }
    if (pw.length > 0) {
      const hash = await sha256Hex(pw);
      const list = pwBuckets.get(hash) ?? [];
      list.push(item.id);
      pwBuckets.set(hash, list);
    }
    const updatedMs = Date.parse(item.updatedAt);
    if (!Number.isNaN(updatedMs) && updatedMs < oldCutoffMs) {
      oldPasswordIds.push(item.id);
    }
  }

  const reusedGroups = Array.from(pwBuckets.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([passwordHash, itemIds]) => ({ passwordHash, itemIds }));

  const total = logins.length;
  let score = 100;
  if (total > 0) {
    const reusedCount = reusedGroups.reduce((sum, g) => sum + g.itemIds.length, 0);
    score -= Math.round((weakIds.length / total) * 45);
    score -= Math.round((reusedCount / total) * 35);
    score -= Math.round((oldPasswordIds.length / total) * 15);
    score = Math.max(0, Math.min(100, score));
  }

  return {
    ok: true as const,
    score,
    totalLogins: total,
    weakIds,
    reusedGroups,
    oldPasswordIds,
    missingTotpCount,
    itemsById,
  };
}

export function normalizeExternalImportItems(fileContent: string): {
  items: VaultItemEnvelope[];
  folders: readonly VaultFolder[];
  formatDetected: string;
} {
  const detectedFormat = detectExternalFormat(fileContent);
  const parsed = importExternalPasswordFile(
    fileContent,
    detectedFormat === 'unknown' ? undefined : detectedFormat
  );
  return {
    items: parsed.items.filter((i) => !i.archived),
    folders: parsed.folders,
    formatDetected: parsed.formatDetected,
  };
}

export function dedupeExternalImportItems(
  existingItems: readonly VaultItemEnvelope[],
  incomingItems: readonly VaultItemEnvelope[]
): { toAdd: VaultItemEnvelope[]; skippedCount: number } {
  const dedupeKey = (item: VaultItemEnvelope) => {
    const p = (item.payload ?? {}) as Partial<LoginPayload>;
    return `${item.title.trim().toLowerCase()}|${(p.username ?? '').trim().toLowerCase()}|${(p.urls?.[0] ?? '').trim().toLowerCase()}`;
  };
  const existingKeys = new Set(existingItems.map(dedupeKey));
  const toAdd: VaultItemEnvelope[] = [];
  let skippedCount = 0;
  for (const item of incomingItems) {
    const k = dedupeKey(item);
    if (existingKeys.has(k)) {
      skippedCount++;
      continue;
    }
    existingKeys.add(k);
    toAdd.push(item);
  }
  return { toAdd, skippedCount };
}
