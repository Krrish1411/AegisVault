import * as React from 'react';
import {
  Wallet,
  Plus,
  Copy,
  Eye,
  EyeOff,
  Check,
  Search,
  Trash2,
  Star,
  Edit2,
  Shield,
} from 'lucide-react';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { EmptyState } from '@/ui/primitives/EmptyState';
import { Dialog } from '@/ui/primitives/Dialog';
import { Input } from '@/ui/primitives/Input';
import { CustomSelect, type SelectOption } from '@/ui/primitives/CustomSelect';
import { BrandMonogram } from '@/ui/components/BrandMonogram';
import { ReorderControls } from '@/ui/components/ReorderControls';
import { AddEditItemModal } from '@/features/items/AddEditItemModal';
import { ItemDetailSheet } from '@/features/items/ItemDetailSheet';
import { appVaultService } from '@/application/services/AppVaultService';
import { inMemorySearchIndex, type SortOrder } from '@/domain/organization/searchIndex';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { useSessionStore } from '@/state/sessionStore';
import { useUiStore } from '@/state/uiStore';
import { cn } from '@/lib/utils';
import type { VaultItemEnvelope, WalletSeedPayload } from '@/domain/vault/types';

function getWalletMonogramBadge(item: VaultItemEnvelope): string {
  const payload = (item.payload ?? {}) as Record<string, string>;
  const chain = (payload.blockchain || '').toLowerCase();
  if (chain.includes('eth')) return 'ETH';
  if (chain.includes('bit') || chain.includes('btc')) return 'BTC';
  if (chain.includes('sol')) return 'SOL';
  if (chain.includes('cos')) return 'ATOM';
  if (item.type === 'ssh_key') return 'SSH';
  if (item.type === 'api_key') return 'API';
  if (item.type === 'private_key') return 'KEY';
  return item.title.trim().slice(0, 2).toUpperCase() || 'WLT';
}

export function WalletsScreen() {
  const [items, setItems] = React.useState<VaultItemEnvelope[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeFilter, setActiveFilter] = React.useState<
    'all' | 'wallet_seed' | 'private_key' | 'ssh_key' | 'api_key'
  >('all');
  const [filterFavoritesOnly, setFilterFavoritesOnly] = React.useState(false);
  const [sortOrder, setSortOrder] = React.useState<SortOrder>('custom');
  const [draggedIndex, setDraggedIndex] = React.useState<number | null>(null);
  const [reorderAnnouncement, setReorderAnnouncement] = React.useState('');

  // Modals & Detail Sheet
  const [showAddEdit, setShowAddEdit] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<VaultItemEnvelope | null>(null);
  const [showMobileDetail, setShowMobileDetail] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<VaultItemEnvelope | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const [revealedSecrets, setRevealedSecrets] = React.useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const activeVaultId = useUiStore((s) => s.activeVaultId);
  const vaultRevision = useUiStore((s) => s.vaultRevision);
  const addToast = useUiStore((s) => s.addToast);
  const clipboardClearSeconds = useSessionStore((s) => s.clipboardClearSeconds);

  const loadData = React.useCallback(() => {
    const domain = appVaultService.getDecryptedVault();
    if (!domain) return;
    const cryptoTypes = new Set(['wallet_seed', 'private_key', 'ssh_key', 'api_key']);
    const results = inMemorySearchIndex
      .search({ query: searchQuery, favoriteOnly: filterFavoritesOnly, sortOrder })
      .filter((i) => {
        if (!cryptoTypes.has(i.type) || i.archived) return false;
        if (activeVaultId !== 'all' && i.vaultId && i.vaultId !== activeVaultId) return false;
        if (activeFilter !== 'all' && i.type !== activeFilter) return false;
        return true;
      });
    setItems(results);
    setSelectedId((prev) => {
      if (prev && results.some((r) => r.id === prev)) return prev;
      return results[0]?.id ?? null;
    });
  }, [searchQuery, filterFavoritesOnly, sortOrder, activeVaultId, activeFilter]);

  React.useEffect(() => {
    loadData();
  }, [loadData, vaultRevision]);

  const selectedItem = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  const handleCopy = async (text: string, label: string) => {
    if (!text) return;
    const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
    await webClipboard.writeText(text, { autoClearMs: clearMs });
    setCopiedKey(label);
    addToast({
      title: `${label} Copied`,
      description:
        clipboardClearSeconds > 0
          ? `Copied securely. Auto-clears in ${clipboardClearSeconds}s.`
          : 'Copied to clipboard.',
      variant: 'default',
    });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleReveal = (id: string) => {
    setRevealedSecrets((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleFavorite = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await appVaultService.toggleFavoriteItem(id);
      loadData();
    } catch {
      addToast({ title: 'Favorite Error', description: 'Failed to update favorite', variant: 'danger' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await appVaultService.deleteItem(deleteTarget.id);
      addToast({
        title: 'Crypto Record Deleted',
        description: `"${deleteTarget.title}" removed permanently.`,
        variant: 'default',
      });
      setDeleteTarget(null);
      setSelectedId(null);
      loadData();
    } catch {
      addToast({ title: 'Delete Error', description: 'Failed to delete item', variant: 'danger' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMoveItem = async (fromIndex: number, deltaOrTarget: number, isAbsolute = false) => {
    const targetIndex = isAbsolute ? deltaOrTarget : fromIndex + deltaOrTarget;
    if (targetIndex < 0 || targetIndex >= items.length || fromIndex === targetIndex) return;
    const reordered = [...items];
    const [moved] = reordered.splice(fromIndex, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);
    setItems(reordered);
    setReorderAnnouncement(`Moved ${moved.title} to position ${targetIndex + 1} of ${reordered.length}.`);
    try {
      await appVaultService.reorderItems(reordered.map((i) => i.id));
    } catch {
      loadData();
    }
  };

  const sortOptions: SelectOption<SortOrder>[] = [
    { value: 'custom', label: 'Custom Order (Reorder)' },
    { value: 'recently_updated', label: 'Recently Updated' },
    { value: 'title_asc', label: 'Name (A to Z)' },
    { value: 'title_desc', label: 'Name (Z to A)' },
  ];

  const selectedPayload = (selectedItem?.payload ?? {}) as Record<string, string>;
  const rawSecret =
    selectedItem?.type === 'wallet_seed'
      ? (selectedPayload.seedPhrase ?? '')
      : selectedPayload.privateKey || selectedPayload.apiKey || '';
  const publicAddress =
    selectedPayload.primaryAddress ||
    selectedPayload.publicKeyOrAddress ||
    selectedPayload.publicKey ||
    selectedPayload.endpoint ||
    '';

  return (
    <div className="flex flex-col h-[calc(100vh-10.5rem)] md:h-[calc(100vh-6.75rem)] w-full gap-4 overflow-hidden animate-fade-in">
      {/* Top Action Bar matching Passwords Screen */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-display font-bold tracking-tight text-ink">
              Crypto Wallets &amp; Keys
            </h1>
            <Badge variant="default" className="font-mono text-xs tabular-nums">
              {items.length} records
            </Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            Cold storage BIP-39 seeds, raw private keys, SSH identities, and API secrets encrypted offline.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingItem(null);
            setShowAddEdit(true);
          }}
          className="gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Wallet / Key</span>
        </Button>
      </div>

      {/* Master-Detail Split View matching PasswordsScreen */}
      <div className="flex flex-1 min-h-0 gap-6 overflow-hidden">
        {/* LEFT PANE */}
        <div className="vault-panel w-full lg:w-[400px] xl:w-[440px] lg:shrink-0 flex flex-col rounded-2xl overflow-hidden h-full">
          <div className="shrink-0 p-4 border-b border-border space-y-3 bg-surface-elevated/35">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'wallet_seed', label: 'Seeds' },
                { id: 'private_key', label: 'Keys' },
                { id: 'ssh_key', label: 'SSH' },
                { id: 'api_key', label: 'API' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setActiveFilter(pill.id as typeof activeFilter);
                    setFilterFavoritesOnly(false);
                  }}
                  className={cn(
                    'min-h-[36px] px-3 py-1 rounded-full text-[13px] font-semibold transition-colors cursor-pointer',
                    activeFilter === pill.id && !filterFavoritesOnly
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'bg-background text-text-secondary border border-border hover:text-ink'
                  )}
                >
                  {pill.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFilterFavoritesOnly((prev) => !prev)}
                className={cn(
                  'min-h-[36px] flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-semibold transition-colors cursor-pointer',
                  filterFavoritesOnly
                    ? 'bg-accent text-accent-foreground shadow-xs'
                    : 'bg-background text-text-secondary border border-border hover:text-ink'
                )}
              >
                <Star className={cn('h-3.5 w-3.5', filterFavoritesOnly ? 'fill-current' : 'text-warning')} />
                <span>Favorites</span>
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wallets, chains, addresses…"
                className="pl-10 h-10 text-sm bg-background border-border"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-xs font-mono text-text-secondary uppercase tracking-wider">Sort / Order</span>
              <div className="w-52">
                <CustomSelect value={sortOrder} onChange={setSortOrder} options={sortOptions} />
              </div>
            </div>

            <div className="sr-only" aria-live="polite">
              {reorderAnnouncement}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-border">
            {items.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <Wallet className="h-8 w-8 mx-auto text-text-muted" />
                <p className="text-sm font-semibold text-ink">No crypto items stored yet</p>
                <p className="text-[13px] text-text-secondary">
                  {searchQuery ? 'Clear search filters to view your keys.' : 'Add a cold storage seed phrase, SSH key, or API secret.'}
                </p>
              </div>
            ) : (
              items.map((item, idx) => {
                const isSelected = selectedItem?.id === item.id;
                const p = (item.payload ?? {}) as Record<string, string>;
                const rowSub =
                  p.blockchain ||
                  p.keyType ||
                  p.endpoint ||
                  item.type.replace(/_/g, ' ');

                return (
                  <div
                    key={item.id}
                    draggable={sortOrder === 'custom'}
                    onDragStart={() => setDraggedIndex(idx)}
                    onDragOver={(e) => {
                      if (sortOrder === 'custom') e.preventDefault();
                    }}
                    onDrop={() => {
                      if (sortOrder === 'custom' && draggedIndex !== null) {
                        void handleMoveItem(draggedIndex, idx, true);
                        setDraggedIndex(null);
                      }
                    }}
                    onClick={() => {
                      setSelectedId(item.id);
                      if (window.innerWidth < 1024) {
                        setShowMobileDetail(true);
                      }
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
                        badgeText={getWalletMonogramBadge(item)}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-ink truncate">{item.title}</div>
                        <div className="text-[13px] text-text-secondary truncate capitalize">
                          {rowSub}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="text-[11px] font-mono uppercase">
                        {getWalletMonogramBadge(item)}
                      </Badge>
                      {sortOrder === 'custom' ? (
                        <ReorderControls
                          label={item.title}
                          index={idx}
                          total={items.length}
                          onMove={(i, delta) => void handleMoveItem(i, delta)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => void handleToggleFavorite(item.id, e)}
                          className="h-9 w-9 flex items-center justify-center rounded-lg text-text-muted hover:text-warning hover:bg-background cursor-pointer"
                          aria-label={`Toggle favorite for ${item.title}`}
                        >
                          <Star
                            className={cn('h-4 w-4', item.favorite && 'fill-warning text-warning')}
                          />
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
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5">
              {/* Inspector Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
                <div className="flex items-center gap-4 min-w-0">
                  <BrandMonogram
                    title={selectedItem.title}
                    badgeText={getWalletMonogramBadge(selectedItem)}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-display font-bold text-ink truncate">
                        {selectedItem.title}
                      </h2>
                      <Badge variant="accent" className="text-xs font-mono capitalize">
                        {selectedItem.type.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <p className="text-[13px] text-text-secondary mt-0.5">
                      Updated {new Date(selectedItem.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => void handleToggleFavorite(selectedItem.id, e)}
                    className="gap-1.5"
                  >
                    <Star
                      className={cn(
                        'h-4 w-4',
                        selectedItem.favorite && 'fill-warning text-warning'
                      )}
                    />
                    <span>{selectedItem.favorite ? 'Favorited' : 'Favorite'}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingItem(selectedItem);
                      setShowAddEdit(true);
                    }}
                    className="gap-1.5"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeleteTarget(selectedItem)}
                    className="gap-1.5 text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>

              {/* BIP-39 Words Grid */}
              {selectedItem.type === 'wallet_seed' ? (
                <div className="rounded-xl border border-border bg-background p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold font-mono uppercase tracking-wider text-text-secondary">
                      BIP-39 Seed Phrase ({(selectedItem.payload as WalletSeedPayload).wordCount || rawSecret.split(/\s+/).filter(Boolean).length} Words)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => toggleReveal(selectedItem.id)}
                        className="gap-1.5 text-xs"
                      >
                        {revealedSecrets[selectedItem.id] ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>{revealedSecrets[selectedItem.id] ? 'Mask' : 'Reveal'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleCopy(rawSecret, 'Seed Phrase')}
                        className="gap-1.5 text-xs"
                      >
                        {copiedKey === 'Seed Phrase' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Copy All Words</span>
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {rawSecret
                      .split(/\s+/)
                      .filter(Boolean)
                      .map((word, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 p-2.5 rounded-lg bg-surface border border-border font-mono text-[13px]"
                        >
                          <span className="text-xs text-text-muted w-5 text-right select-none tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="font-semibold text-ink truncate">
                            {revealedSecrets[selectedItem.id] ? word : '••••••'}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold font-mono uppercase tracking-wider text-text-secondary">
                      Secret Key / Token Payload
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => toggleReveal(selectedItem.id)}
                        className="gap-1.5 text-xs"
                      >
                        {revealedSecrets[selectedItem.id] ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>{revealedSecrets[selectedItem.id] ? 'Mask' : 'Reveal'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleCopy(rawSecret, 'Secret Key')}
                        className="gap-1.5 text-xs"
                      >
                        {copiedKey === 'Secret Key' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Copy Key</span>
                      </Button>
                    </div>
                  </div>

                  <pre className="p-3.5 rounded-lg bg-surface border border-border text-[13px] font-mono text-ink overflow-x-auto whitespace-pre-wrap break-all">
                    {revealedSecrets[selectedItem.id]
                      ? rawSecret || '—'
                      : '••••••••••••••••••••••••••••••••••••••••'}
                  </pre>
                </div>
              )}

              {/* Public Address & Metadata Card */}
              <div className="rounded-xl border border-border bg-background divide-y divide-border">
                {publicAddress && (
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono uppercase tracking-wider text-text-secondary">
                        {selectedItem.type === 'api_key' ? 'API Endpoint' : 'Public Address / Key'}
                      </div>
                      <div className="text-[13px] font-mono text-ink break-all mt-0.5">
                        {publicAddress}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleCopy(publicAddress, 'Public Address')}
                      aria-label="Copy public address"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {selectedPayload.notes && (
                  <div className="p-4 space-y-1">
                    <div className="text-xs font-mono uppercase tracking-wider text-text-secondary">
                      Encrypted Notes
                    </div>
                    <p className="text-[13px] text-ink leading-relaxed whitespace-pre-wrap">
                      {selectedPayload.notes}
                    </p>
                  </div>
                )}

                <div className="p-4 flex items-center gap-2 text-xs text-text-secondary">
                  <Shield className="h-4 w-4 text-accent shrink-0" />
                  <span>Protected in local RAM only when unlocked · Zero network exfiltration.</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={<Wallet className="h-8 w-8 text-accent" />}
                title="Select a wallet or key"
                description="Choose an entry on the left to reveal seed phrases, private keys, or copy public addresses."
                primaryAction={
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingItem(null);
                      setShowAddEdit(true);
                    }}
                  >
                    Add Wallet / Key
                  </Button>
                }
              />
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
          setShowMobileDetail(false);
          setEditingItem(item);
          setShowAddEdit(true);
        }}
        onDeleted={loadData}
        onItemUpdated={loadData}
      />

      {/* Add / Edit Modal (Uses unified AddEditItemModal with Mandatory/Optional bifurcation) */}
      <AddEditItemModal
        open={showAddEdit}
        onOpenChange={setShowAddEdit}
        defaultType="wallet_seed"
        editingItem={editingItem}
        onSaved={loadData}
      />

      {/* Obsidian Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Crypto Record"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Seed phrases cannot be recovered once deleted.`}
      >
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(null)}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={handleConfirmDelete}
            isLoading={isDeleting}
          >
            Delete Permanently
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
