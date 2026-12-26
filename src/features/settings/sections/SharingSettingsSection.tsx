import {
  Share2,
  Download,
  Upload,
  Users,
  Key,
  Printer,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { Input } from '@/ui/primitives/Input';
import type { getSyncMetadata } from '@/domain/sync/syncEngine';
import type { SyncProviderId } from '@/domain/sync/syncTypes';

interface SharingSettingsSectionProps {
  mode: 'sharing' | 'sync';
  onOpenExportShare: () => void;
  onOpenImportShare: () => void;
  onOpenEmergencyAccess: () => void;
  onOpenEmergencyUnlock: () => void;
  onOpenEmergencyKit: () => void;
  // Sync props
  syncProviderId: SyncProviderId;
  syncWebDavUrl: string;
  syncWebDavUser: string;
  syncWebDavPass: string;
  syncDriveToken: string;
  syncPassphrase: string;
  isSyncing: boolean;
  syncMeta: ReturnType<typeof getSyncMetadata>;
  onSetSyncProviderId: (id: SyncProviderId) => void;
  onSetSyncWebDavUrl: (v: string) => void;
  onSetSyncWebDavUser: (v: string) => void;
  onSetSyncWebDavPass: (v: string) => void;
  onSetSyncDriveToken: (v: string) => void;
  onSetSyncPassphrase: (v: string) => void;
  onSyncNow: () => void;
}

export function SharingSettingsSection({
  mode,
  onOpenExportShare,
  onOpenImportShare,
  onOpenEmergencyAccess,
  onOpenEmergencyUnlock,
  onOpenEmergencyKit,
  syncProviderId,
  syncWebDavUrl,
  syncWebDavUser,
  syncWebDavPass,
  syncDriveToken,
  syncPassphrase,
  isSyncing,
  syncMeta,
  onSetSyncProviderId,
  onSetSyncWebDavUrl,
  onSetSyncWebDavUser,
  onSetSyncWebDavPass,
  onSetSyncDriveToken,
  onSetSyncPassphrase,
  onSyncNow,
}: SharingSettingsSectionProps) {
  if (mode === 'sync') {
    return (
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Zero-Knowledge Sync</CardTitle>
            <Badge variant="accent">BYO Encrypted Sync</Badge>
          </div>
          <CardDescription className="text-xs">
            Sync only already-encrypted `.aegisvault` blobs across devices via your own WebDAV server, Google Drive AppData, or LAN QR.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
            <span>
              Status:{' '}
              <strong className="text-text-primary">
                {isSyncing ? 'Syncing…' : syncMeta ? 'Ready' : 'Not synced yet'}
              </strong>
            </span>
            <span className="font-mono tabular-nums">
              {syncMeta
                ? `Last synced: ${new Date(syncMeta.lastSyncedAt).toLocaleString()}`
                : 'No sync history'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'webdav', label: 'WebDAV' },
                { id: 'gdrive_appdata', label: 'Google Drive' },
                { id: 'lan_qr', label: 'LAN QR' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSetSyncProviderId(opt.id)}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  syncProviderId === opt.id
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {syncProviderId === 'webdav' && (
            <div className="space-y-2.5">
              <Input
                value={syncWebDavUrl}
                onChange={(e) => onSetSyncWebDavUrl(e.target.value)}
                placeholder="https://cloud.example.com/remote.php/dav/files/user/aegisvault.aegisvault"
                aria-label="WebDAV file URL"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  value={syncWebDavUser}
                  onChange={(e) => onSetSyncWebDavUser(e.target.value)}
                  placeholder="WebDAV username (optional)"
                  aria-label="WebDAV username"
                />
                <Input
                  type="password"
                  value={syncWebDavPass}
                  onChange={(e) => onSetSyncWebDavPass(e.target.value)}
                  placeholder="WebDAV app password"
                  aria-label="WebDAV password"
                />
              </div>
            </div>
          )}

          {syncProviderId === 'gdrive_appdata' && (
            <Input
              type="password"
              value={syncDriveToken}
              onChange={(e) => onSetSyncDriveToken(e.target.value)}
              placeholder="Google OAuth PKCE access token (drive.appdata)"
              aria-label="Google Drive OAuth token"
            />
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="password"
              value={syncPassphrase}
              onChange={(e) => onSetSyncPassphrase(e.target.value)}
              placeholder="Encrypted sync passphrase (min 12 chars)…"
              aria-label="Sync encryption passphrase"
              className="flex-1"
            />
            <Button
              type="button"
              size="sm"
              onClick={onSyncNow}
              isLoading={isSyncing}
              className="min-h-[40px] px-4 gap-1.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Sync Now</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Family & Peer Encrypted Sharing */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Granular Sharing & Family Packages</CardTitle>
            <Badge variant="accent">End-to-End Encrypted</Badge>
          </div>
          <CardDescription className="text-xs">
            Share full vaults, specific folders, or selected credentials using independent sharing passphrases. Your master passphrase is never revealed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                  <Share2 className="h-4 w-4 text-accent" />
                  <span>Export Encrypted Package</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Bundle and encrypt items with a custom recipient passphrase and role assignment.
                </p>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={onOpenExportShare}
                className="w-full gap-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Create .aegispkg</span>
              </Button>
            </div>

            <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                  <Upload className="h-4 w-4 text-accent" />
                  <span>Import Sharing Package</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Decrypt incoming .aegispkg bundles and merge items into your current vault.
                </p>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={onOpenImportShare}
                className="w-full gap-1.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import .aegispkg</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Emergency Access & Digital Legacy */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Emergency Access & Digital Legacy</CardTitle>
            <Badge variant="accent">Zero-Knowledge Grants</Badge>
          </div>
          <CardDescription className="text-xs">
            Designate trusted beneficiaries or legal executors with encrypted grant tokens, security waiting periods, and physical cold storage kits.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Digital Emergency Grants */}
            <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                  <Users className="h-4 w-4 text-accent" />
                  <span>Trusted Beneficiaries</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Create encrypted emergency packages with custom waiting notices (0 to 30 days) and PIN protection.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="default"
                  onClick={onOpenEmergencyAccess}
                  className="flex-1 gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Manage Contacts</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onOpenEmergencyUnlock}
                  className="gap-1.5 text-xs cursor-pointer"
                  title="Beneficiary Unlock Tool"
                >
                  <Key className="h-3.5 w-3.5" />
                  <span>Unlock Tool</span>
                </Button>
              </div>
            </div>

            {/* Printable Cold Emergency Kit */}
            <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                  <Printer className="h-4 w-4 text-accent" />
                  <span>Physical Cold Kit</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Print an offline recovery document for a physical safe or safety deposit box with recovery phrase and critical items.
                </p>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={onOpenEmergencyKit}
                className="w-full gap-1.5 text-xs cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Print Emergency Kit</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
