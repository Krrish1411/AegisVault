import { computeBlobRevision, type SyncProvider, type SyncPullResult, type SyncPushResult } from './syncTypes';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const BACKUP_FILENAME = 'aegisvault-sync.aegisvault';

export interface GoogleDriveSyncConfig {
  readonly accessToken: string;
}

export class GoogleDriveSyncProvider implements SyncProvider {
  readonly id = 'gdrive_appdata' as const;
  private readonly accessToken: string;

  constructor(config: GoogleDriveSyncConfig) {
    this.accessToken = config.accessToken;
  }

  private async findExistingFileId(): Promise<{ id: string; modifiedTime?: string } | null> {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
    const url = `${DRIVE_FILES_API}?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Google Drive query failed (${res.status})`);
    }
    const data = (await res.json()) as { files?: Array<{ id: string; modifiedTime?: string }> };
    return data.files?.[0] ?? null;
  }

  async pullEncryptedBlob(): Promise<SyncPullResult | null> {
    const file = await this.findExistingFileId();
    if (!file) return null;

    const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}?alt=media`, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Google Drive download failed (${res.status})`);
    }
    const containerJson = await res.text();
    const revision = await computeBlobRevision(containerJson);
    return {
      containerJson,
      revision,
      updatedAt: file.modifiedTime ?? new Date().toISOString(),
    };
  }

  async pushEncryptedBlob(containerJson: string): Promise<SyncPushResult> {
    const existing = await this.findExistingFileId();
    if (existing) {
      const res = await fetch(
        `${DRIVE_UPLOAD_API}/${encodeURIComponent(existing.id)}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: containerJson,
        }
      );
      if (!res.ok) {
        throw new Error(`Google Drive update failed (${res.status})`);
      }
    } else {
      const metadata = { name: BACKUP_FILENAME, parents: ['appDataFolder'] };
      const boundary = 'aegisvault_sync_boundary';
      const body =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
        `${containerJson}\r\n--${boundary}--`;

      const res = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      });
      if (!res.ok) {
        throw new Error(`Google Drive upload failed (${res.status})`);
      }
    }

    const revision = await computeBlobRevision(containerJson);
    return { revision };
  }
}
