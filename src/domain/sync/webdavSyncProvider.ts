import { computeBlobRevision, type SyncProvider, type SyncPullResult, type SyncPushResult } from './syncTypes';
import { ValidationError } from '@/lib/errors/VaultError';

export interface WebDavSyncConfig {
  readonly fileUrl: string; // e.g. https://cloud.example.com/remote.php/dav/files/user/aegisvault.aegisvault
  readonly username?: string;
  readonly password?: string;
}

export class WebDavSyncProvider implements SyncProvider {
  readonly id = 'webdav' as const;
  private readonly config: WebDavSyncConfig;

  constructor(config: WebDavSyncConfig) {
    const parsed = new URL(config.fileUrl);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      throw new ValidationError('WebDAV sync URL must use HTTPS (except localhost).');
    }
    this.config = config;
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = { ...extra };
    if (this.config.username || this.config.password) {
      const token = btoa(`${this.config.username ?? ''}:${this.config.password ?? ''}`);
      headers['Authorization'] = `Basic ${token}`;
    }
    return headers;
  }

  async pullEncryptedBlob(): Promise<SyncPullResult | null> {
    const res = await fetch(this.config.fileUrl, {
      method: 'GET',
      headers: this.buildHeaders(),
    });
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`WebDAV pull failed (${res.status})`);
    }
    const containerJson = await res.text();
    const revision = res.headers.get('ETag') ?? (await computeBlobRevision(containerJson));
    const updatedAt = res.headers.get('Last-Modified') ?? new Date().toISOString();
    return { containerJson, revision, updatedAt };
  }

  async pushEncryptedBlob(containerJson: string, expectedRevision?: string): Promise<SyncPushResult> {
    const headers = this.buildHeaders({
      'Content-Type': 'application/json; charset=utf-8',
    });
    if (expectedRevision && expectedRevision.startsWith('"')) {
      headers['If-Match'] = expectedRevision;
    }

    const res = await fetch(this.config.fileUrl, {
      method: 'PUT',
      headers,
      body: containerJson,
    });
    if (!res.ok) {
      throw new Error(`WebDAV push failed (${res.status})`);
    }
    const revision = res.headers.get('ETag') ?? (await computeBlobRevision(containerJson));
    return { revision };
  }
}
