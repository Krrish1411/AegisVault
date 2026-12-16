import type { AttachmentMetadata } from '@/domain/vault/types';
import { createTrackedBlobUrl, revokeTrackedBlobUrl } from './blobUrlRegistry';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
};

const SAFE_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
]);

/**
 * Escapes untrusted strings for safe HTML interpolation in printable documents.
 */
export function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str.replace(/[&<>"'`]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Validates and normalizes an external URL, permitting strictly http: and https: protocols.
 * Rejects javascript:, data:, vbscript:, file:, and malformed URIs.
 */
export function sanitizeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject explicit non-HTTP(S) schemes immediately before normalizing
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:/i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Opens generated printable HTML in an opener-isolated Blob tab with strict CSP.
 */
export function openPrintableHtmlSafely(html: string): boolean {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = createTrackedBlobUrl(blob);
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
  setTimeout(() => {
    revokeTrackedBlobUrl(blobUrl);
  }, 60_000);
  return true;
}

export interface SafeAttachmentPreview {
  kind: 'text' | 'image' | 'pdf' | 'unsupported';
  textContent?: string;
  blobUrl?: string;
}

function hasPdfHeader(data: Uint8Array): boolean {
  if (data.byteLength < 5) return false;
  return (
    data[0] === 0x25 && // %
    data[1] === 0x50 && // P
    data[2] === 0x44 && // D
    data[3] === 0x46 && // F
    data[4] === 0x2d    // -
  );
}

/**
 * Creates a safe in-memory preview for decrypted attachments.
 * Prevents active HTML/SVG execution in same-origin Blob iframes.
 */
export function createSafeAttachmentPreview(
  data: Uint8Array,
  meta: AttachmentMetadata
): SafeAttachmentPreview {
  const mime = (meta.mediaType || '').toLowerCase().split(';')[0]?.trim() ?? '';
  const lowerName = (meta.filename || '').toLowerCase();

  const isPlainText =
    mime === 'text/plain' ||
    mime === 'text/csv' ||
    mime === 'application/json' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.json');

  if (isPlainText) {
    return {
      kind: 'text',
      textContent: new TextDecoder().decode(data),
    };
  }

  if (SAFE_IMAGE_MIME_TYPES.has(mime)) {
    const blob = new Blob([data as unknown as BlobPart], { type: mime });
    return {
      kind: 'image',
      blobUrl: createTrackedBlobUrl(blob),
    };
  }

  if (mime === 'application/pdf' && hasPdfHeader(data)) {
    const blob = new Blob([data as unknown as BlobPart], { type: 'application/pdf' });
    return {
      kind: 'pdf',
      blobUrl: createTrackedBlobUrl(blob),
    };
  }

  return { kind: 'unsupported' };
}
