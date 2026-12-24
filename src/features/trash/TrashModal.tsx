import * as React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { appVaultService } from '@/application/services/AppVaultService';
import { isInTrash, trashDaysLeft, TRASH_KEEP_DAYS } from '@/domain/organization/trash';
import { useUiStore } from '@/state/uiStore';
import type { VaultItemEnvelope } from '@/domain/vault/types';

export function TrashModal() {
  const open = useUiStore((s) => s.trashOpen);
  const setOpen = useUiStore((s) => s.setTrashOpen);
  const addToast = useUiStore((s) => s.addToast);
  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const [confirming, setConfirming] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const items = React.useMemo(() => {
    void vaultRevision;
    if (!open) return [];
    return (appVaultService.getDecryptedVault()?.items ?? [])
      .filter(isInTrash)
      .sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''));
  }, [open, vaultRevision]);

  const run = async (action: () => Promise<unknown>, title: string) => {
    setBusy(true);
    try {
      await action();
      addToast({ title, variant: 'default' });
    } catch (err) {
      addToast({
        title: "That didn't work",
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'danger',
      });
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  const renderRow = (item: VaultItemEnvelope) => {
    const daysLeft = trashDaysLeft(item);
    return (
      <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
          <p className="text-[13px] text-text-secondary tabular-nums">
            {item.type.replace(/_/g, ' ')} · {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
          </p>
        </div>
        {confirming === item.id ? (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>
              Keep
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={() => void run(() => appVaultService.deleteItem(item.id), 'Deleted for good')}
            >
              Delete for good
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void run(() => appVaultService.restoreItemFromTrash(item.id), 'Restored')}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirming(item.id)}
              aria-label={`Delete ${item.title} for good`}
              className="text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}
      </li>
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Bin"
      description={`Deleted items stay here for ${TRASH_KEEP_DAYS} days, then they are removed for good.`}
      size="lg"
    >
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-text-secondary">The bin is empty.</p>
      ) : (
        <ul className="space-y-2 pt-1">{items.map(renderRow)}</ul>
      )}
    </Dialog>
  );
}
