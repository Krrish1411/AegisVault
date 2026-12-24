import * as React from 'react';
import { Capacitor } from '@capacitor/core';
import { Upload, CheckCircle2 } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { CustomSelect } from '@/ui/primitives/CustomSelect';
import {
  importExternalPasswordFile,
  detectExternalFormat,
  type ExternalFormat,
} from '@/domain/migration/externalImporters';
import { prepareImport } from '@/domain/migration/importMerge';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';
import type { VaultItemEnvelope, VaultFolder } from '@/domain/vault/types';

export interface ImportExternalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete?: () => void;
}

export function ImportExternalModal({
  open,
  onOpenChange,
  onImportComplete,
}: ImportExternalModalProps) {
  const addToast = useUiStore((s) => s.addToast);

  const [fileContent, setFileContent] = React.useState<string | null>(null);
  const [filename, setFilename] = React.useState<string | null>(null);
  const [selectedFormat, setSelectedFormat] = React.useState<ExternalFormat>('unknown');
  const [isImporting, setIsImporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [parsedData, setParsedData] = React.useState<{
    items: VaultItemEnvelope[];
    folders: VaultFolder[];
    formatDetected: ExternalFormat;
  } | null>(null);
  const [skipDuplicates, setSkipDuplicates] = React.useState(true);

  const prepared = React.useMemo(() => {
    if (!parsedData) return null;
    const domain = appVaultService.getDecryptedVault();
    return prepareImport(domain?.items ?? [], domain?.folders ?? [], parsedData, skipDuplicates);
  }, [parsedData, skipDuplicates]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setFileContent(content);
        try {
          const detected = detectExternalFormat(content);
          setSelectedFormat(detected);
          const result = importExternalPasswordFile(content, detected);
          setParsedData(result);
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to parse file');
          setParsedData(null);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleFormatChange = (fmt: ExternalFormat) => {
    setSelectedFormat(fmt);
    if (fileContent) {
      try {
        const result = importExternalPasswordFile(fileContent, fmt);
        setParsedData(result);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to parse with selected format');
        setParsedData(null);
      }
    }
  };

  const handleCommitImport = async () => {
    if (!prepared || prepared.items.length === 0) return;
    setIsImporting(true);
    setError(null);

    try {
      await appVaultService.saveItemsBulk(prepared.items, prepared.newFolders);

      const skipped = skipDuplicates ? prepared.duplicateCount : 0;
      addToast({
        title: 'Import finished',
        description: `${prepared.items.length} added${skipped > 0 ? `, ${skipped} exact ${skipped === 1 ? 'copy' : 'copies'} skipped` : ''}.`,
        variant: 'success',
      });

      useUiStore.getState().bumpVaultRevision();
      handleReset();
      onOpenChange(false);
      onImportComplete?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  const handleReset = () => {
    setFileContent(null);
    setFilename(null);
    setSelectedFormat('unknown');
    setParsedData(null);
    setSkipDuplicates(true);
    setError(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        if (isImporting) return;
        if (!newOpen) handleReset();
        onOpenChange(newOpen);
      }}
      title="Import from Other Password Managers"
      description="Migrate credentials from Bitwarden, 1Password, LastPass, Dashlane, KeePass, Chromium-based browsers, Safari, Firefox, Proton Pass, and RoboForm."
    >
      <div className="space-y-4 pt-2">
        {error && (
          <div className="p-3 text-xs text-danger bg-danger/10 border border-danger/20 rounded-md">
            {error}
          </div>
        )}

        {!parsedData ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-text-secondary">Password Export File</label>
              <input
                type="file"
                id="import-external-file-input"
                accept={Capacitor.isNativePlatform() ? '*/*' : '.csv,.json,.txt'}
                onChange={handleFileSelect}
                className="hidden"
              />
              {Capacitor.isNativePlatform() ? (
                <div className="rounded-lg border border-border bg-surface-subtle p-4 space-y-2.5 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('import-external-file-input')?.click()}
                    className="w-full min-h-[48px] gap-2"
                  >
                    <Upload className="h-4 w-4 text-accent" />
                    <span>{filename ? `Change File (${filename})` : 'Tap to Select CSV or JSON File'}</span>
                  </Button>
                  <p className="text-[11px] text-text-muted">
                    Bitwarden, 1Password, LastPass, Dashlane, KeePass, Chromium-based browsers, Safari, Firefox, Proton Pass
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-center hover:border-accent transition-colors">
                  <Upload className="h-7 w-7 text-text-muted" />
                  <div className="text-xs text-text-primary font-medium">
                    {filename ? filename : 'Select CSV or JSON export file'}
                  </div>
                  <div className="text-[10px] text-text-muted">
                    Bitwarden, 1Password, LastPass, Dashlane, KeePass, Chromium-based browsers, Safari, Firefox, Proton Pass
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById('import-external-file-input')?.click()}
                  >
                    Select File
                  </Button>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg border border-border bg-surface-subtle">
              <div>
                <span className="text-xs font-semibold text-text-primary">Detected Format</span>
                <div className="text-xs text-text-muted uppercase font-mono mt-0.5">
                  {parsedData.formatDetected.replace('_', ' ')}
                </div>
              </div>

              <div className="w-full sm:w-56">
                <CustomSelect
                  value={selectedFormat}
                  onChange={(val) => handleFormatChange(val as ExternalFormat)}
                  aria-label="Import file format"
                  searchable
                  options={[
                    { value: 'bitwarden_json', label: 'Bitwarden JSON' },
                    { value: 'bitwarden_csv', label: 'Bitwarden CSV' },
                    { value: '1password_csv', label: '1Password CSV' },
                    { value: 'lastpass_csv', label: 'LastPass CSV' },
                    { value: 'dashlane_csv', label: 'Dashlane CSV' },
                    { value: 'keepass_csv', label: 'KeePass CSV' },
                    { value: 'safari_csv', label: 'Apple Safari / iCloud Keychain CSV' },
                    { value: 'proton_csv', label: 'Proton Pass CSV' },
                    { value: 'roboform_csv', label: 'RoboForm CSV' },
                    { value: 'enpass_csv', label: 'Enpass CSV' },
                    { value: 'browser_csv', label: 'Chromium / Edge / Firefox CSV' },
                    { value: 'generic_csv', label: 'Generic CSV' },
                  ]}
                />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-text-primary">
                <span>Items to Migrate ({parsedData.items.length})</span>
                <Badge variant="accent">
                  {parsedData.folders.length} Folders
                </Badge>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {parsedData.items.length === 0 ? (
                  <p className="text-xs text-text-secondary p-3 rounded-md bg-surface-subtle">
                    No valid login rows found. Expected CSV columns: <code className="font-mono">name/title, url, username, password</code>.
                  </p>
                ) : parsedData.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2 rounded-md bg-surface-subtle text-xs"
                  >
                    <div className="truncate max-w-[200px]">
                      <span className="font-semibold text-text-primary">{item.title}</span>
                      {typeof item.payload === 'object' && item.payload && 'username' in item.payload && (
                        <div className="text-[11px] text-text-secondary truncate">
                          {String(item.payload.username)}
                        </div>
                      )}
                    </div>
                    <Badge variant="default" className="text-[10px]">
                      {item.type.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {prepared && prepared.duplicateCount > 0 && (
              <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-[13px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  disabled={isImporting}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  Skip {prepared.duplicateCount} exact {prepared.duplicateCount === 1 ? 'copy' : 'copies'} (same site, username and password)
                </span>
              </label>
            )}

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
              <Button variant="ghost" size="sm" onClick={handleReset} disabled={isImporting}>
                Select Another File
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleCommitImport}
                disabled={isImporting || !prepared || prepared.items.length === 0}
                className="gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isImporting ? 'Importing…' : `Import ${prepared?.items.length ?? 0} records`}</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
