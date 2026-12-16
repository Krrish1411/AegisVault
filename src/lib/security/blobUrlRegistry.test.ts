import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createTrackedBlobUrl,
  revokeTrackedBlobUrl,
  revokeAllTrackedBlobUrls,
  getTrackedBlobUrlCount,
} from './blobUrlRegistry';

describe('blobUrlRegistry', () => {
  beforeEach(() => {
    revokeAllTrackedBlobUrls();
  });

  it('tracks created blob URLs and revokes them individually or all at once', () => {
    let seq = 0;
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const createMock = vi.fn(() => `blob:test-${++seq}`);
    const revokeMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createMock });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeMock });

    try {
      const url1 = createTrackedBlobUrl(new Blob(['a']));
      const url2 = createTrackedBlobUrl(new Blob(['b']));
      expect(getTrackedBlobUrlCount()).toBe(2);

      revokeTrackedBlobUrl(url1);
      expect(revokeMock).toHaveBeenCalledWith(url1);
      expect(getTrackedBlobUrlCount()).toBe(1);

      revokeAllTrackedBlobUrls();
      expect(revokeMock).toHaveBeenCalledWith(url2);
      expect(getTrackedBlobUrlCount()).toBe(0);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: origCreate });
      Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: origRevoke });
    }
  });
});
