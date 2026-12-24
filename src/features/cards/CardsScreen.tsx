import * as React from 'react';
import { CreditCard, Plus, Search, Star } from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { Badge } from '@/ui/primitives/Badge';
import { Dialog } from '@/ui/primitives/Dialog';
import { BrandMonogram } from '@/ui/components/BrandMonogram';
import { ReorderControls } from '@/ui/components/ReorderControls';
import { AddEditItemModal } from '@/features/items/AddEditItemModal';
import { ItemDetailSheet } from '@/features/items/ItemDetailSheet';
import { ObsidianItemInspector } from '@/features/items/ObsidianItemInspector';
import { detectCardIssuer, maskCardNumber } from '@/domain/cards/cardHelpers';
import { appVaultService } from '@/application/services/AppVaultService';
import { inMemorySearchIndex } from '@/domain/organization/searchIndex';
import { useUiStore } from '@/state/uiStore';
import { cn } from '@/lib/utils';
import type { VaultItemEnvelope, CardPayload } from '@/domain/vault/types';

export function CardsScreen() {
  const vaultRevision = useUiStore((state) => state.vaultRevision);
  const addToast = useUiStore((state) => state.addToast);
  const [items, setItems] = React.useState<VaultItemEnvelope[]>([]);
  const [allVaultItems, setAllVaultItems] = React.useState<VaultItemEnvelope[]>([]);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterType, setFilterType] = React.useState<'all' | 'credit_card' | 'debit_card'>('all');
  const [filterFavoritesOnly, setFilterFavoritesOnly] = React.useState(false);
  const [reorderMode, setReorderMode] = React.useState(false);

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [showMobileDetail, setShowMobileDetail] = React.useState(false);
  const [showAddEdit, setShowAddEdit] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<VaultItemEnvelope | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<VaultItemEnvelope | null>(null);

  const refreshCards = React.useCallback(() => {
    const domain = appVaultService.getDecryptedVault();
    if (!domain) return;
    setAllVaultItems(domain.items.filter((i) => !i.archived));
    const results = inMemorySearchIndex.search({ query: searchQuery }).filter((i) => {
      if (i.archived) return false;
      if (filterFavoritesOnly && !i.favorite) return false;
      if (filterType === 'all') return i.type === 'credit_card' || i.type === 'debit_card';
      return i.type === filterType;
    });

    results.sort((a, b) => {
      if (reorderMode || typeof a.sortOrder === 'number' || typeof b.sortOrder === 'number') {
        const ao = typeof a.sortOrder === 'number' ? a.sortOrder : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.sortOrder === 'number' ? b.sortOrder : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
      }
      if (Boolean(a.favorite) !== Boolean(b.favorite)) {
        return a.favorite ? -1 : 1;
      }
      return a.title.localeCompare(b.title);
    });

    setItems(results);
    setSelectedId((prev) => {
      if (prev && results.some((i) => i.id === prev)) return prev;
      return results[0]?.id ?? null;
    });
  }, [searchQuery, filterType, filterFavoritesOnly, reorderMode]);

  React.useEffect(() => {
    refreshCards();
  }, [refreshCards, vaultRevision]);

  const selectedItem = React.useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  const handleMoveCard = async (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    if (!moved) return;
    copy.splice(nextIdx, 0, moved);
    setItems(copy);
    await appVaultService.reorderItems(copy.map((i) => i.id));
  };

  const handleToggleFavorite = async (itemId: string) => {
    await appVaultService.toggleFavoriteItem(itemId);
    refreshCards();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await appVaultService.moveItemToTrash(deleteTarget.id);
    addToast({
      title: 'Card Deleted',
      description: `${deleteTarget.title} removed from vault.`,
      variant: 'default',
    });
    setDeleteTarget(null);
    refreshCards();
  };

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-7.5rem)] lg:min-h-[540px] gap-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-ink flex items-center gap-2.5">
            <CreditCard className="h-6 w-6 text-accent" />
            <span>Payment &amp; Credit Cards</span>
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Credit cards, debit cards, CVVs, and expiry records with zero plaintext persistence.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingItem(null);
            setShowAddEdit(true);
          }}
          className="gap-2 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Card</span>
        </Button>
      </div>

      {/* Master-Detail Split View */}
      <div className="flex-1 min-h-0 flex gap-4">
        {/* LEFT PANE: Cards List */}
        <div className="vault-panel w-full lg:w-[390px] xl:w-[420px] shrink-0 flex flex-col rounded-2xl overflow-hidden lg:h-full">
          <div className="p-3.5 border-b border-border space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cards by name or cardholder…"
                className="pl-10 h-10 text-sm bg-background border-border"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All Cards'],
                  ['credit_card', 'Credit'],
                  ['debit_card', 'Debit'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterType(key)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                    filterType === key
                      ? 'bg-accent text-white'
                      : 'bg-background text-text-secondary hover:text-ink border border-border'
                  )}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFilterFavoritesOnly((v) => !v)}
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer',
                  filterFavoritesOnly
                    ? 'bg-amber-500 text-white'
                    : 'bg-background text-text-secondary hover:text-ink border border-border'
                )}
              >
                <Star className="h-3 w-3" />
                <span>Fav</span>
              </button>
              <button
                type="button"
                onClick={() => setReorderMode((v) => !v)}
                className={cn(
                  'px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ml-auto',
                  reorderMode
                    ? 'bg-accent/20 text-accent border border-accent/40'
                    : 'bg-background text-text-secondary hover:text-ink border border-border'
                )}
              >
                {reorderMode ? 'Done' : 'Reorder'}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-border">
            {items.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <CreditCard className="h-8 w-8 mx-auto text-text-muted" />
                <p className="text-sm font-semibold text-ink">No payment cards stored</p>
                <p className="text-[13px] text-text-secondary">
                  {searchQuery ? 'Clear filters to view your cards.' : 'Add a credit or debit card to keep card details handy offline.'}
                </p>
              </div>
            ) : (
              items.map((item, idx) => {
                const payload = item.payload as Partial<CardPayload>;
                const issuer = detectCardIssuer(payload.cardNumber ?? '');
                const isSelected = selectedItem?.id === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      if (window.innerWidth < 1024) setShowMobileDetail(true);
                    }}
                    className={cn(
                      'relative px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors',
                      isSelected ? 'bg-surface-elevated/80' : 'hover:bg-surface-elevated/40'
                    )}
                  >
                    {isSelected && (
                      <div aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1 bg-accent" />
                    )}

                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <BrandMonogram
                        title={item.title}
                        badgeText={issuer.slice(0, 2).toUpperCase()}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-ink truncate">{item.title}</div>
                        <div className="text-[13px] text-text-secondary truncate flex items-center gap-2 font-mono tabular-nums">
                          <span>{maskCardNumber(payload.cardNumber ?? '')}</span>
                          {payload.expiryMonth && payload.expiryYear && (
                            <span className="text-xs text-text-muted">
                              {payload.expiryMonth}/{payload.expiryYear}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="text-[11px] font-mono uppercase">
                        {issuer}
                      </Badge>
                      {reorderMode ? (
                        <ReorderControls
                          label={item.title}
                          index={idx}
                          total={items.length}
                          onMove={(i, delta) => void handleMoveCard(i, delta)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleFavorite(item.id);
                          }}
                          className="h-9 w-9 flex items-center justify-center rounded-lg text-text-muted hover:text-warning hover:bg-background cursor-pointer"
                          aria-label={`Toggle favorite for ${item.title}`}
                        >
                          <Star className={cn('h-4 w-4', item.favorite && 'fill-warning text-warning')} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: Obsidian Detail Inspector */}
        <div className="vault-panel hidden lg:flex flex-1 flex-col rounded-2xl overflow-hidden h-full">
          {selectedItem ? (
            <ObsidianItemInspector
              item={selectedItem}
              badgeText={detectCardIssuer((selectedItem.payload as Partial<CardPayload>).cardNumber ?? '').slice(0, 4).toUpperCase()}
              allItems={allVaultItems}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onEdit={(item) => {
                setEditingItem(item);
                setShowAddEdit(true);
              }}
              onDelete={setDeleteTarget}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <CreditCard className="h-10 w-10 text-text-muted" />
              <p className="text-sm font-semibold text-ink">Select a card to inspect</p>
              <p className="text-xs text-text-secondary max-w-sm">
                Reveal full card numbers, CVVs, expiry dates, and linked bank accounts cleanly.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Detail Sheet */}
      <ItemDetailSheet
        item={selectedItem}
        open={showMobileDetail}
        onOpenChange={setShowMobileDetail}
        onEdit={(item) => {
          setEditingItem(item);
          setShowAddEdit(true);
        }}
        onDeleted={refreshCards}
        onItemUpdated={refreshCards}
      />

      {/* Add / Edit Card Modal */}
      <AddEditItemModal
        open={showAddEdit}
        onOpenChange={(open) => {
          setShowAddEdit(open);
          if (!open) setEditingItem(null);
        }}
        defaultType="credit_card"
        editingItem={editingItem}
        onSaved={refreshCards}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Card?"
        description={`"${deleteTarget?.title}" moves to the bin and stays there for 30 days. You can restore it from Settings.`}
        size="sm"
      >
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={() => void handleConfirmDelete()}>
            Move to bin
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
