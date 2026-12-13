import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  sanitizeExternalUrl,
  createSafeAttachmentPreview,
} from './sanitize';
import type { AttachmentMetadata } from '@/domain/vault/types';

describe('Security Sanitization Helpers', () => {
  it('escapes HTML meta-characters cleanly', () => {
    const payload = `<script>alert("xss")</script> & 'img' \`onerror=1\``;
    const escaped = escapeHtml(payload);
    expect(escaped).not.toContain('<script>');
    expect(escaped).toContain('&lt;script&gt;');
    expect(escaped).toContain('&amp;');
    expect(escaped).toContain('&quot;');
    expect(escaped).toContain('&#39;');
    expect(escaped).toContain('&#96;');
  });

  it('permits http/https URLs and blocks javascript:/data:/file: URIs', () => {
    expect(sanitizeExternalUrl('https://github.com/login')).toBe('https://github.com/login');
    expect(sanitizeExternalUrl('http://example.com')).toBe('http://example.com/');
    expect(sanitizeExternalUrl('proton.me')).toBe('https://proton.me/');

    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('JAVASCRIPT:alert(document.cookie)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('file:///etc/passwd')).toBeNull();
  });

  it('refuses HTML/SVG spoofing inside PDF-named attachments', () => {
    const htmlBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    const spoofedMeta: AttachmentMetadata = {
      id: 'att-1',
      filename: 'evil.pdf',
      mediaType: 'text/html',
      sizeBytes: htmlBytes.byteLength,
      createdAt: new Date().toISOString(),
    };
    expect(createSafeAttachmentPreview(htmlBytes, spoofedMeta).kind).toBe('unsupported');

    const fakePdfHeaderMeta: AttachmentMetadata = {
      ...spoofedMeta,
      mediaType: 'application/pdf',
    };
    expect(createSafeAttachmentPreview(htmlBytes, fakePdfHeaderMeta).kind).toBe('unsupported');

    const svgMeta: AttachmentMetadata = {
      ...spoofedMeta,
      filename: 'xss.svg',
      mediaType: 'image/svg+xml',
    };
    expect(createSafeAttachmentPreview(htmlBytes, svgMeta).kind).toBe('unsupported');
  });
});
