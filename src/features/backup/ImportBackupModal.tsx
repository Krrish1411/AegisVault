import * as React from 'react';
import { Capacitor } from '@capacitor/core';
import { Upload, Lock, FileArchive, Check, ShieldAlert } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { SecretInput } from '@/ui/primitives/SecretInput';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';

export interface ImportBackupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
  freshDeviceMode?: boolean;
}

export function ImportBackupModal({
  open,
  onOpenChange,
  onImported,
  freshDeviceMode = false,
}: ImportBackupModalProps) {
  const addToast = useUiStore((state) => state.addToast);

  const [backupFile, setBackupFile] = React.useState<File | null>(null);
  const [fileContent, setFileContent] = React.useState<string | null>(null);
  const [password, setPassword] = React.useState('');
  const [newMasterPassword, setNewMasterPassword] = React.useState('');
  const [mode, setMode] = React.useState<'replace' | 'merge'>('merge');
  const [isImporting, setIsImporting] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>(undefined);
  const isNative = Capacitor.isNativePlatform();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setBackupFile(null);
      setFileContent(null);
      setPassword('');
      setNewMasterPassword('');
      setMode('merge');
      setError(undefined);
    }
  }, [open]);

  const processSelectedFile = (file: File) => {
    setBackupFile(file);
    setError(undefined);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setFileContent(content);
    };
    reader.onerror = () => {
      setError('Failed to read file');
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    processSelectedFile(file);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileContent) {
      setError('Please select a valid .aegisvault backup file');
      return;
    }
    if (!password) {
      setError('Please enter the backup decryption password');
      return;
    }

    setIsImporting(true);
    setError(undefined);

    try {
      if (freshDeviceMode) {
        if (newMasterPassword && newMasterPassword.trim().length < 12) {
          setError('New Master Password must be at least 12 characters');
          setIsImporting(false);
          return;
        }
        await appVaultService.restoreVaultFromBackup(
          fileContent,
          password,
          newMasterPassword.trim() || undefined
        );
        addToast({
          title: 'Vault Restored Successfully',
          description: 'Your encrypted backup has been restored onto this device.',
          variant: 'success',
        });
      } else {
        await appVaultService.importVault(fileContent, password, mode);
        addToast({
          title: 'Vault Imported Successfully',
          description:
            mode === 'replace'
              ? 'Vault has been replaced with imported backup.'
              : 'Imported items merged into your active vault.',
          variant: 'success',
        });
      }

      useUiStore.getState().bumpVaultRevision();
      onImported();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={freshDeviceMode ? 'Restore .aegisvault Backup' : 'Import Encrypted Backup'}
      description={
        freshDeviceMode
          ? 'Decrypt your .aegisvault backup file to restore your vault on this device.'
          : 'Restore an encrypted .aegisvault backup file. Your active vault is preserved until imported data is fully verified.'
      }
    >
      <form onSubmit={handleImport} className="space-y-4 pt-2">
        {/* File Selector */}
        <div className="space-y-1.5">
          <label htmlFor="backup-file-input" className="text-xs font-medium text-text-secondary flex items-center gap-1.5">
            <FileArchive className="h-3.5 w-3.5 text-accent" />
            <span>Select Backup File (.aegisvault or .json)</span>
          </label>
          <input
            ref={fileInputRef}
            id="backup-file-input"
            type="file"
            accept={isNative ? '*/*' : '.aegisvault,.json'}
            onChange={handleFileChange}
            disabled={isImporting}
            className="hidden"
          />
          {isNative ? (
            <Button
              type="button"
              variant="outline"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] gap-2 justify-center"
            >
              <Upload className="h-4 w-4 text-accent shrink-0" />
              <span className="truncate">
                {backupFile ? `Change Backup (${backupFile.name})` : 'Tap to Select Backup File'}
              </span>
            </Button>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isImporting) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (isImporting) return;
                const file = e.dataTransfer.files?.[0];
                if (file) processSelectedFile(file);
              }}
              className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
                isDragging
                  ? 'border-accent bg-accent/5'
                  : 'border-border hover:border-accent/60'
              }`}
            >
              <Upload className="h-7 w-7 text-text-muted" />
              <div className="text-xs text-text-primary font-medium">
                {backupFile ? backupFile.name : 'Drag & drop your .aegisvault backup here'}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{backupFile ? 'Change File' : 'Select Backup File'}</span>
              </Button>
            </div>
          )}
          {backupFile && (
            <p className="text-[11px] text-text-secondary font-mono pt-1">
              Selected: {backupFile.name} ({(backupFile.size / 1024).toFixed(1)} KB)
            </p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label htmlFor="import-password" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-accent" />
            <span>Backup Password</span>
          </label>
          <SecretInput
            id="import-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password used to encrypt this backup…"
            disabled={isImporting}
            allowCopy={false}
          />
        </div>

        {freshDeviceMode ? (
          <div className="space-y-1.5">
            <label htmlFor="restore-new-master" className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-accent" />
              <span>New Master Password (optional, min 12 chars)</span>
            </label>
            <SecretInput
              id="restore-new-master"
              value={newMasterPassword}
              onChange={(e) => setNewMasterPassword(e.target.value)}
              placeholder="Leave blank to reuse backup password…"
              disabled={isImporting}
              allowCopy={false}
            />
          </div>
        ) : (
        <>
        {/* Mode Selector */}
        <div className="space-y-2 pt-1">
          <label className="text-[13px] font-semibold text-ink">Import Strategy</label>
          <div className="grid grid-cols-2 gap-2.5 text-[13px]">
            <button
              type="button"
              onClick={() => setMode('merge')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                mode === 'merge'
                  ? 'border-accent bg-accent/15 text-ink font-semibold'
                  : 'border-border bg-background/70 text-text-secondary hover:text-ink'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span>Merge Items</span>
                {mode === 'merge' && <Check className="h-3.5 w-3.5 text-accent" />}
              </div>
              <p className="text-xs font-normal text-text-secondary leading-relaxed">
                Add non-duplicate items while preserving existing entries.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                mode === 'replace'
                  ? 'border-danger bg-danger/10 text-danger font-semibold'
                  : 'border-border bg-background/70 text-text-secondary hover:text-ink'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span>Replace Vault</span>
                {mode === 'replace' && <Check className="h-3.5 w-3.5" />}
              </div>
              <p className="text-xs font-normal text-text-secondary leading-relaxed">
                Overwrite active vault items with the backup contents.
              </p>
            </button>
          </div>
        </div>

        {mode === 'replace' && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-danger/10 border border-danger/25 text-danger text-[13px]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Warning: Replacing your vault will overwrite your current items.</span>
          </div>
        )}
        </>
        )}

        {error && <p className="text-[13px] font-medium text-danger" role="alert">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isImporting}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            size="sm"
            isLoading={isImporting}
            disabled={isImporting || !fileContent || !password}
            className="gap-1.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Decrypt & Import</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
