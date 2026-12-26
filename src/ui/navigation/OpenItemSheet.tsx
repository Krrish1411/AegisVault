import * as React from 'react';
import { appVaultService } from '@/application/services/AppVaultService';
import { useUiStore } from '@/state/uiStore';
import type { VaultItemEnvelope } from '@/domain/vault/types';

const PasswordDetailSheet = React.lazy(() =>
  import('@/features/passwords/PasswordDetailSheet').then((m) => ({
    default: m.PasswordDetailSheet,
  }))
);
const ItemDetailSheet = React.lazy(() =>
  import('@/features/items/ItemDetailSheet').then((m) => ({
    default: m.ItemDetailSheet,
  }))
);
const AddEditItemModal = React.lazy(() =>
  import('@/features/items/AddEditItemModal').then((m) => ({
    default: m.AddEditItemModal,
  }))
);

/** Shows the item picked in the command palette, on whichever screen the person is. */
export function OpenItemSheet() {
  const openItemId = useUiStore((s) => s.openItemId);
  const setOpenItemId = useUiStore((s) => s.setOpenItemId);
  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const bumpVaultRevision = useUiStore((s) => s.bumpVaultRevision);
  const [editingItem, setEditingItem] = React.useState<VaultItemEnvelope | null>(null);

  const item = React.useMemo(() => {
    void vaultRevision;
    if (!openItemId) return null;
    return appVaultService.getDecryptedVault()?.items.find((i) => i.id === openItemId) ?? null;
  }, [openItemId, vaultRevision]);

  const close = () => setOpenItemId(null);
  const sheetProps = {
    item,
    onOpenChange: (open: boolean) => {
      if (!open) close();
    },
    onEdit: (next: VaultItemEnvelope) => {
      close();
      setEditingItem(next);
    },
    onDeleted: () => {
      close();
      bumpVaultRevision();
    },
  };

  const showPasswordSheet = item?.type === 'login';
  const showItemSheet = item !== null && item.type !== 'login';
  const showEditModal = editingItem !== null;

  if (!showPasswordSheet && !showItemSheet && !showEditModal) return null;

  return (
    <React.Suspense fallback={null}>
      {showPasswordSheet && <PasswordDetailSheet {...sheetProps} open />}
      {showItemSheet && <ItemDetailSheet {...sheetProps} open />}
      {showEditModal && (
        <AddEditItemModal
          open
          onOpenChange={(open) => {
            if (!open) setEditingItem(null);
          }}
          editingItem={editingItem}
          onSaved={bumpVaultRevision}
        />
      )}
    </React.Suspense>
  );
}
