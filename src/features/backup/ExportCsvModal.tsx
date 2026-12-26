import * as React from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { StepUpAuthModal } from '@/features/security/StepUpAuthModal';
import { appVaultService } from '@/application/services/AppVaultService';
import { buildVaultCsv } from '@/security/export/csvExport';
import { createTrackedBlobUrl, revokeTrackedBlobUrl } from '@/lib/security/blobUrlRegistry';
import { useUiStore } from '@/state/uiStore';

export interface ExportCsvModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExportCsvModal({ open, onOpenChange }: ExportCsvModalProps) {
  const addToast = useUiStore((s) => s.addToast);
  const [understoodRisk, setUnderstoodRisk] = React.useState(false);
  const [showStepUp, setShowStepUp] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setUnderstoodRisk(false);
      setShowStepUp(false);
    }
  }, [open]);

  const performCsvDownload = () => {
    const domain = appVaultService.getDecryptedVault();
    if (!domain) return;

    const csvContent = buildVaultCsv(domain.items);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = createTrackedBlobUrl(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.download = `aegisvault-unencrypted-${dateStamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => revokeTrackedBlobUrl(url), 1000);

    addToast({
      title: 'Readable Spreadsheet (CSV) Downloaded',
      description: 'Delete this file as soon as you finish using it — anyone who opens it can read your passwords.',
      variant: 'warning',
    });
    onOpenChange(false);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Export Readable Spreadsheet (CSV)"
        description="Download all vault items in a spreadsheet-compatible UTF-8 CSV file."
        size="md"
      >
        <div className="space-y-4 pt-2">
          <div className="rounded-xl border border-danger/35 bg-danger/10 p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-danger shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs text-ink/90 leading-relaxed">
              <p className="font-bold text-danger">Security Warning: Plaintext File</p>
              <p>
                Unlike <code>.aegisvault</code> locked backups, this <strong>.csv</strong> file is{' '}
                <strong>NOT password-protected</strong>. Anyone who opens it in Excel, Google Sheets, or a text editor
                can read every password, 2FA secret, card number, CVV, and PIN.
              </p>
              <p>
                Only use CSV export if you need to migrate to another tool or review items in a spreadsheet, and delete it immediately afterward.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-surface cursor-pointer select-none">
            <input
              type="checkbox"
              checked={understoodRisk}
              onChange={(e) => setUnderstoodRisk(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)] rounded cursor-pointer"
            />
            <span className="text-xs text-ink font-medium leading-relaxed">
              I understand this CSV file shows my passwords in plain readable text and must be kept private and deleted after use.
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={!understoodRisk}
              onClick={() => setShowStepUp(true)}
              className="gap-1.5"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Verify &amp; Download CSV</span>
            </Button>
          </div>
        </div>
      </Dialog>

      <StepUpAuthModal
        open={showStepUp}
        onOpenChange={setShowStepUp}
        actionLabel="export unencrypted CSV"
        onVerified={performCsvDownload}
      />
    </>
  );
}
