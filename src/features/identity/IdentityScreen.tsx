import * as React from 'react';
import { UserCheck, Plus, Search, Star, Sparkles } from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { Badge } from '@/ui/primitives/Badge';
import { Dialog } from '@/ui/primitives/Dialog';
import { BrandMonogram } from '@/ui/components/BrandMonogram';
import { AddEditItemModal } from '@/features/items/AddEditItemModal';
import { ItemDetailSheet } from '@/features/items/ItemDetailSheet';
import { ObsidianItemInspector } from '@/features/items/ObsidianItemInspector';
import { generateBurnerPersona, formatAddress } from '@/domain/generator/burnerPersonaGenerator';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { appVaultService } from '@/application/services/AppVaultService';
import { inMemorySearchIndex } from '@/domain/organization/searchIndex';
import { useUiStore } from '@/state/uiStore';
import { generateSecureId } from '@/lib/security/ids';
import { cn } from '@/lib/utils';
import type { VaultItemEnvelope } from '@/domain/vault/types';

export function IdentityScreen() {
  const vaultRevision = useUiStore((state) => state.vaultRevision);
  const addToast = useUiStore((state) => state.addToast);
  const activeVaultId = useUiStore((state) => state.activeVaultId);

  const [items, setItems] = React.useState<VaultItemEnvelope[]>([]);
  const [allVaultItems, setAllVaultItems] = React.useState<VaultItemEnvelope[]>([]);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | 'address' | 'indian' | 'travel' | 'insurance'>('all');
  const [filterFavoritesOnly, setFilterFavoritesOnly] = React.useState(false);

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [showMobileDetail, setShowMobileDetail] = React.useState(false);
  const [showAddEdit, setShowAddEdit] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<VaultItemEnvelope | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<VaultItemEnvelope | null>(null);

  const identityTypes = React.useMemo(
    () =>
      new Set([
        'identity',
        'address',
        'pan',
        'aadhaar',
        'passport',
        'driving_license',
        'voter_id',
        'tax_id',
        'insurance',
        'emergency_contact',
      ]),
    []
  );

  const refreshIdentity = React.useCallback(() => {
    const domain = appVaultService.getDecryptedVault();
    if (!domain) return;
    setAllVaultItems(domain.items.filter((i) => !i.archived));
    const results = inMemorySearchIndex.search({ query: searchQuery }).filter((i) => {
      if (i.archived) return false;
      if (filterFavoritesOnly && !i.favorite) return false;
      if (!identityTypes.has(i.type)) return false;

      if (categoryFilter === 'address') return i.type === 'address' || i.type === 'identity';
      if (categoryFilter === 'indian') return i.type === 'pan' || i.type === 'aadhaar' || i.type === 'voter_id';
      if (categoryFilter === 'travel') return i.type === 'passport' || i.type === 'driving_license';
      if (categoryFilter === 'insurance') return i.type === 'insurance' || i.type === 'emergency_contact';
      return true;
    });

    results.sort((a, b) => {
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
  }, [searchQuery, categoryFilter, filterFavoritesOnly, identityTypes]);

  React.useEffect(() => {
    refreshIdentity();
  }, [refreshIdentity, vaultRevision]);

  const selectedItem = React.useMemo(
    () => items.find((i) => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  const handleQuickCreateBurner = async () => {
    const burner = generateBurnerPersona();
    const formatted = formatAddress(burner);
    const now = new Date().toISOString();
    await appVaultService.saveItem({
      id: generateSecureId('item'),
      type: 'address',
      title: burner.title,
      favorite: false,
      archived: false,
      vaultId: activeVaultId !== 'all' ? activeVaultId : 'vault-personal',
      createdAt: now,
      updatedAt: now,
      payload: burner as unknown as Record<string, unknown>,
      tags: ['burner', 'disposable', 'persona'],
    });
    await webClipboard.writeText(formatted);
    addToast({
      title: 'Burner Persona Created & Copied',
      description: `Saved ${burner.fullName} (${burner.city}) and copied address to clipboard.`,
      variant: 'default',
    });
    refreshIdentity();
  };

  const handleToggleFavorite = async (itemId: string) => {
    await appVaultService.toggleFavoriteItem(itemId);
    refreshIdentity();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await appVaultService.moveItemToTrash(deleteTarget.id);
    addToast({
      title: 'Identity Record Deleted',
      description: `${deleteTarget.title} removed from vault.`,
      variant: 'default',
    });
    setDeleteTarget(null);
    refreshIdentity();
  };

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-7.5rem)] lg:min-h-[540px] gap-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-ink flex items-center gap-2.5">
            <UserCheck className="h-6 w-6 text-accent" />
            <span>Identity &amp; Documents</span>
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Passports, addresses, burner personas, PAN, Aadhaar, licenses, and insurance.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => void handleQuickCreateBurner()} className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            <span>Burner Persona</span>
          </Button>
          <Button
            onClick={() => {
              setEditingItem(null);
              setShowAddEdit(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Add Identity</span>
          </Button>
        </div>
      </div>

      {/* Master-Detail Split View */}
      <div className="flex-1 min-h-0 flex gap-4">
        {/* LEFT PANE: Identity List */}
        <div className="vault-panel w-full lg:w-[390px] xl:w-[420px] shrink-0 flex flex-col rounded-2xl overflow-hidden lg:h-full">
          <div className="p-3.5 border-b border-border space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search IDs, passports, addresses…"
                className="pl-10 h-10 text-sm bg-background border-border"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['address', 'Address'],
                  ['indian', 'PAN/Aadhaar'],
                  ['travel', 'Travel'],
                  ['insurance', 'Insurance'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategoryFilter(key)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                    categoryFilter === key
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
                  'px-2 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ml-auto',
                  filterFavoritesOnly
                    ? 'bg-amber-500 text-white'
                    : 'bg-background text-text-secondary hover:text-ink border border-border'
                )}
              >
                <Star className="h-3 w-3" />
                <span>Fav</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-border">
            {items.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <UserCheck className="h-8 w-8 mx-auto text-text-muted" />
                <p className="text-sm font-semibold text-ink">No identity records found</p>
                <p className="text-[13px] text-text-secondary">
                  {searchQuery ? 'Clear filters to view your identity records.' : 'Store passports, PAN, Aadhaar, or generate a burner persona.'}
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const p = (item.payload ?? {}) as Record<string, string>;
                const sub = p.fullName || p.holderName || p.city || item.type.replace(/_/g, ' ');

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
                        badgeText={item.type.slice(0, 2).toUpperCase()}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-ink truncate">{item.title}</div>
                        <div className="text-[13px] text-text-secondary truncate capitalize">{sub}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="text-[11px] font-mono capitalize">
                        {item.type.replace(/_/g, ' ')}
                      </Badge>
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
              badgeText={selectedItem.type.slice(0, 3).toUpperCase()}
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
              <UserCheck className="h-10 w-10 text-text-muted" />
              <p className="text-sm font-semibold text-ink">Select an identity record to inspect</p>
              <p className="text-xs text-text-secondary max-w-sm">
                View document numbers, addresses, and custom fields without leaving this screen.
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
        onDeleted={refreshIdentity}
        onItemUpdated={refreshIdentity}
      />

      {/* Add / Edit Identity Modal */}
      <AddEditItemModal
        open={showAddEdit}
        onOpenChange={(open) => {
          setShowAddEdit(open);
          if (!open) setEditingItem(null);
        }}
        defaultType="identity"
        editingItem={editingItem}
        onSaved={refreshIdentity}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Identity Record?"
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
