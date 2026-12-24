import * as React from 'react';
import { appVaultService } from '@/application/services/AppVaultService';
import { PasswordDetailSheet } from '@/features/passwords/PasswordDetailSheet';
import { ItemDetailSheet } from '@/features/items/ItemDetailSheet';
import { AddEditItemModal } from '@/features/items/AddEditItemModal';
import { useUiStore } from '@/state/uiStore';
import type { VaultItemEnvelope } from '@/domain/vault/types';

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

  return (
    <>
      <PasswordDetailSheet {...sheetProps} open={item?.type === 'login'} />
      <ItemDetailSheet {...sheetProps} open={item !== null && item.type !== 'login'} />
      <AddEditItemModal
        open={editingItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
        editingItem={editingItem}
        onSaved={bumpVaultRevision}
      />
    </>
  );
}
