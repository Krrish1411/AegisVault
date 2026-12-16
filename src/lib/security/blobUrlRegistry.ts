const activeUrls = new Set<string>();

/**
 * Creates an object URL and tracks it so it can be revoked en masse on vault lock.
 */
export function createTrackedBlobUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  activeUrls.add(url);
  return url;
}

/**
 * Revokes a single tracked object URL and removes it from the active set.
 */
export function revokeTrackedBlobUrl(url: string): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } finally {
    activeUrls.delete(url);
  }
}

/**
 * Revokes all tracked object URLs (called on vault lock / session teardown).
 */
export function revokeAllTrackedBlobUrls(): void {
  for (const url of activeUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revocation errors
    }
  }
  activeUrls.clear();
}

export function getTrackedBlobUrlCount(): number {
  return activeUrls.size;
}
