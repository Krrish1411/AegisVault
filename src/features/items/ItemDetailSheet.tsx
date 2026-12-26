import * as React from 'react';
import { generateSecureId } from '@/lib/security/ids';
import { createTrackedBlobUrl, revokeTrackedBlobUrl } from '@/lib/security/blobUrlRegistry';
import {
  Calendar,
  Edit2,
  Trash2,
  Copy,
  Check,
  Star,
  Archive,
  FileText,
  Download,
} from 'lucide-react';
import { Sheet } from '@/ui/primitives/Sheet';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { Dialog } from '@/ui/primitives/Dialog';
import type {
  VaultItemEnvelope,
  VaultItemType,
  BankAccountPayload,
  MpinHistoryEntry,
  AttachmentMetadata,
  DocumentPayload,
} from '@/domain/vault/types';
import { appVaultService } from '@/application/services/AppVaultService';
import { webClipboard } from '@/platform/web/WebClipboardPort';
import { createSafeAttachmentPreview, type SafeAttachmentPreview } from '@/lib/security/sanitize';
import { useSessionStore } from '@/state/sessionStore';
import { useUiStore } from '@/state/uiStore';
import { BankAccountDetailSection } from './detail-sections/BankAccountDetailSection';
import { CardAndIdentityDetailSection } from './detail-sections/CardAndIdentityDetailSection';
import { SecretAndLinkedRecordsSection } from './detail-sections/SecretAndLinkedRecordsSection';

export interface ItemDetailSheetProps {
  item: VaultItemEnvelope | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (item: VaultItemEnvelope) => void;
  onDeleted: () => void;
  onItemUpdated?: () => void;
  onQuickAddLinked?: (itemType: VaultItemType, bankAccountId: string) => void;
}

export function ItemDetailSheet({
  item,
  open,
  onOpenChange,
  onEdit,
  onDeleted,
  onItemUpdated,
  onQuickAddLinked,
}: ItemDetailSheetProps) {
  const addToast = useUiStore((state) => state.addToast);
  const clipboardClearSeconds = useSessionStore((state) => state.clipboardClearSeconds);

  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [revealedFields, setRevealedFields] = React.useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [showMpinHistory, setShowMpinHistory] = React.useState(false);
  const [isRestoringMpin, setIsRestoringMpin] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = React.useState(false);
  const [previewMeta, setPreviewMeta] = React.useState<AttachmentMetadata | null>(null);
  const [previewKind, setPreviewKind] = React.useState<SafeAttachmentPreview['kind']>('unsupported');
  const [previewBlobUrl, setPreviewBlobUrl] = React.useState<string | null>(null);
  const [previewTextContent, setPreviewTextContent] = React.useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setRevealedFields(new Set());
      setCopiedKey(null);
      setShowMpinHistory(false);
    }
  }, [open, item]);

  const domain = appVaultService.getDecryptedVault();
  const linkedAttachments = React.useMemo(() => {
    if (!domain || !item) return [];
    return domain.attachments.filter(
      (att) => att.linkedItemId === item.id || item.attachmentIds?.includes(att.id)
    );
  }, [domain, item]);

  const linkedDocumentItems = React.useMemo(() => {
    if (!domain || !item) return [];
    return domain.items.filter((i) => {
      if (i.type !== 'document') return false;
      const docPayload = i.payload as unknown as DocumentPayload;
      return (
        docPayload?.linkedItemId === item.id ||
        (item.linkedItemIds && item.linkedItemIds.includes(i.id))
      );
    });
  }, [domain, item]);

  const linkedRelatedRecords = React.useMemo(() => {
    if (!domain || !item) return [];
    const directId = (item.payload as Record<string, unknown>)?.linkedBankAccountId as
      | string
      | undefined;
    return domain.items.filter((i) => {
      if (i.id === item.id || i.type === 'document') return false;
      const candidateLinkedBank = (i.payload as Record<string, unknown>)?.linkedBankAccountId as
        | string
        | undefined;
      return (
        (directId && i.id === directId) ||
        candidateLinkedBank === item.id ||
        Boolean(item.linkedItemIds && item.linkedItemIds.includes(i.id))
      );
    });
  }, [domain, item]);

  if (!item) return null;

  const toggleReveal = (fieldName: string) => {
    setRevealedFields((prev) => {
      const next = new Set(prev);
      if (next.has(fieldName)) next.delete(fieldName);
      else next.add(fieldName);
      return next;
    });
  };

  const copyToClipboard = async (label: string, text: string, keyName: string) => {
    if (!text) return;
    const clearMs = clipboardClearSeconds > 0 ? clipboardClearSeconds * 1000 : 0;
    await webClipboard.writeText(text, { autoClearMs: clearMs });
    setCopiedKey(keyName);
    addToast({
      title: `${label} Copied`,
      description:
        clipboardClearSeconds > 0
          ? `Copied to clipboard (auto-clears in ${clipboardClearSeconds} seconds).`
          : 'Copied to clipboard.',
      variant: 'default',
    });
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await appVaultService.moveItemToTrash(item.id);
      addToast({ title: 'Item Deleted', description: `"${item.title}" removed from your encrypted vault.`, variant: 'default' });
      setShowDeleteConfirm(false);
      onOpenChange(false);
      onDeleted();
    } catch (err) {
      addToast({ title: 'Delete Failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'danger' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleArchive = async () => {
    try {
      await appVaultService.toggleArchiveItem(item.id);
      addToast({
        title: item.archived ? 'Item Restored' : 'Item Archived',
        description: item.archived ? `"${item.title}" moved to active vault items.` : `"${item.title}" moved to archive.`,
        variant: 'default',
      });
      onItemUpdated?.();
      onOpenChange(false);
    } catch (err) {
      addToast({ title: 'Archive failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'danger' });
    }
  };

  const handleToggleFavorite = async () => {
    try {
      await appVaultService.toggleFavoriteItem(item.id);
      addToast({
        title: item.favorite ? 'Removed from Favorites' : 'Added to Favorites',
        description: `"${item.title}" favorite status updated.`,
        variant: 'default',
      });
      onItemUpdated?.();
    } catch (err) {
      addToast({ title: 'Favorite failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'danger' });
    }
  };

  const handleRestoreMpin = async (historicPin: string) => {
    if (!item || item.type !== 'bank_account') return;
    setIsRestoringMpin(true);
    try {
      const currentBankPayload = (item.payload as unknown as Partial<BankAccountPayload>) || {};
      const currentMpin = currentBankPayload.mpin || '';
      const updatedHistory: MpinHistoryEntry[] = [...(currentBankPayload.mpinHistory || [])];
      if (currentMpin && currentMpin !== historicPin) {
        updatedHistory.unshift({ id: generateSecureId('field'), pin: currentMpin, archivedAt: new Date().toISOString() });
      }
      const updatedPayload: BankAccountPayload = {
        bankName: currentBankPayload.bankName || '',
        accountHolderName: currentBankPayload.accountHolderName || '',
        accountNumber: currentBankPayload.accountNumber || '',
        ...currentBankPayload,
        mpin: historicPin,
        mpinHistory: updatedHistory,
      };
      await appVaultService.saveItem({
        ...item,
        payload: updatedPayload as unknown as Record<string, unknown>,
        updatedAt: new Date().toISOString(),
      });
      addToast({ title: 'MPIN Restored', description: 'Selected historic MPIN has been restored as active.', variant: 'default' });
      onItemUpdated?.();
    } catch (err) {
      addToast({ title: 'Restore Failed', description: err instanceof Error ? err.message : 'Could not restore MPIN', variant: 'danger' });
    } finally {
      setIsRestoringMpin(false);
    }
  };

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !item) return;
    setIsUploadingAttachment(true);
    try {
      const buffer = await file.arrayBuffer();
      await appVaultService.addAttachment({ filename: file.name, mediaType: file.type || 'application/octet-stream', data: new Uint8Array(buffer) }, item.id);
      addToast({ title: 'File Attached', description: `Linked "${file.name}" to ${item.title}.`, variant: 'success' });
      onItemUpdated?.();
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      addToast({ title: 'Attach Failed', description: err instanceof Error ? err.message : 'Could not attach file', variant: 'danger' });
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const handleDownloadAttachment = async (att: AttachmentMetadata) => {
    try {
      const { data } = await appVaultService.getDecryptedAttachment(att.id);
      const blob = new Blob([data as unknown as BlobPart], { type: att.mediaType });
      const url = createTrackedBlobUrl(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => revokeTrackedBlobUrl(url), 1000);
      addToast({ title: 'Downloaded', description: `"${att.filename}" downloaded.`, variant: 'default' });
    } catch {
      addToast({ title: 'Download Failed', description: 'Failed to download attachment', variant: 'danger' });
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) revokeTrackedBlobUrl(previewBlobUrl);
    setPreviewMeta(null);
    setPreviewKind('unsupported');
    setPreviewBlobUrl(null);
    setPreviewTextContent(null);
  };

  const handlePreviewAttachment = async (att: AttachmentMetadata) => {
    setIsPreviewLoading(true);
    setPreviewMeta(att);
    try {
      const { data } = await appVaultService.getDecryptedAttachment(att.id);
      const preview = createSafeAttachmentPreview(data, att);
      setPreviewKind(preview.kind);
      if (preview.kind === 'text') setPreviewTextContent(preview.textContent ?? '');
      else if (preview.blobUrl) setPreviewBlobUrl(preview.blobUrl);
    } catch {
      addToast({ title: 'Preview Failed', description: 'Failed to decrypt document', variant: 'danger' });
      closePreview();
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleUnlinkAttachment = async (attId: string) => {
    if (!item) return;
    try {
      await appVaultService.linkAttachmentToItem(attId, null);
      addToast({ title: 'Document Unlinked', description: 'Removed attachment link from this item.', variant: 'default' });
      onItemUpdated?.();
    } catch {
      addToast({ title: 'Unlink Failed', description: 'Failed to unlink document', variant: 'danger' });
    }
  };

  const payload = item.payload as Record<string, string>;
  const bankPayload = item.type === 'bank_account' ? (item.payload as unknown as BankAccountPayload) : null;

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={item.title}
        description={`${item.type.replace(/_/g, ' ').toUpperCase()} • Updated ${new Date(item.updatedAt).toLocaleDateString()}`}
      >
        <div className="space-y-6 pt-4">
          {/* Header Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant="default">{item.type.replace(/_/g, ' ')}</Badge>
              {item.favorite && (
                <Badge variant="accent" className="flex items-center gap-1">
                  <Star className="h-3 w-3 fill-current" />
                  <span>Favorite</span>
                </Badge>
              )}
              {item.archived && (
                <Badge variant="warning" className="flex items-center gap-1">
                  <Archive className="h-3 w-3" />
                  <span>Archived</span>
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="sm" onClick={handleToggleFavorite} title={item.favorite ? 'Unmark Favorite' : 'Mark Favorite'} className="h-8 px-2 text-xs">
                <Star className={`h-3.5 w-3.5 ${item.favorite ? 'text-warning fill-current' : ''}`} />
              </Button>
              <Button variant="ghost" size="sm" onClick={handleToggleArchive} title={item.archived ? 'Restore to Active' : 'Archive Item'} className="h-8 px-2 text-xs text-text-muted hover:text-text-primary">
                <Archive className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => { onOpenChange(false); onEdit(item); }} className="h-8 gap-1 text-xs">
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(true)} className="h-8 text-xs text-danger hover:bg-danger/10 hover:text-danger">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {item.type === 'bank_account' && bankPayload && (
            <BankAccountDetailSection
              bankPayload={bankPayload}
              revealedFields={revealedFields}
              copiedKey={copiedKey}
              showMpinHistory={showMpinHistory}
              isRestoringMpin={isRestoringMpin}
              toggleReveal={toggleReveal}
              copyToClipboard={copyToClipboard}
              onToggleMpinHistory={() => setShowMpinHistory((v) => !v)}
              onRestoreMpin={handleRestoreMpin}
            />
          )}

          <CardAndIdentityDetailSection
            item={item}
            payload={payload}
            revealedFields={revealedFields}
            copiedKey={copiedKey}
            toggleReveal={toggleReveal}
            copyToClipboard={copyToClipboard}
          />

          <SecretAndLinkedRecordsSection
            item={item}
            payload={payload}
            revealedFields={revealedFields}
            copiedKey={copiedKey}
            linkedAttachments={linkedAttachments}
            linkedDocumentItems={linkedDocumentItems}
            linkedRelatedRecords={linkedRelatedRecords}
            fileInputRef={fileInputRef}
            isUploadingAttachment={isUploadingAttachment}
            toggleReveal={toggleReveal}
            copyToClipboard={copyToClipboard}
            onQuickUpload={handleQuickUpload}
            onPreviewAttachment={handlePreviewAttachment}
            onDownloadAttachment={handleDownloadAttachment}
            onUnlinkAttachment={handleUnlinkAttachment}
            onQuickAddLinked={onQuickAddLinked}
          />

          {/* Custom Fields */}
          {item.customFields && item.customFields.length > 0 && (
            <div className="space-y-2.5 pt-4 border-t border-border">
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary font-mono">
                Custom Fields ({item.customFields.length})
              </h4>
              <div className="space-y-2">
                {item.customFields.map((cf) => (
                  <div key={cf.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-background/60">
                    <div className="min-w-0">
                      <div className="text-xs text-text-secondary">{cf.label}</div>
                      <div className="text-[13px] font-mono font-medium text-ink break-all">{cf.value || '—'}</div>
                    </div>
                    {cf.value && (
                      <button type="button" onClick={() => copyToClipboard(cf.label, cf.value, cf.id)} className="p-2 text-text-secondary hover:text-ink rounded-lg hover:bg-surface-elevated cursor-pointer" aria-label={`Copy ${cf.label}`}>
                        {copiedKey === cf.id ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-border space-y-1 text-[11px] text-text-muted">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              <span>Created: {new Date(item.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              <span>Updated: {new Date(item.updatedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>
      </Sheet>

      <Dialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete Item"
        description={`"${item.title}" moves to the bin and stays there for 30 days. You can restore it from Settings.`}
      >
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={handleDelete} isLoading={isDeleting} disabled={isDeleting}>Delete Item</Button>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(previewMeta)}
        onOpenChange={(open) => { if (!open) closePreview(); }}
        title={previewMeta?.filename ?? 'Document Preview'}
        description={previewMeta ? `${previewMeta.mediaType} • ${(previewMeta.sizeBytes / 1024).toFixed(1)} KB` : ''}
      >
        <div className="space-y-4 pt-2">
          {isPreviewLoading ? (
            <div className="py-12 text-center text-xs text-text-muted font-mono animate-pulse">Decrypting and rendering payload...</div>
          ) : previewKind === 'text' && previewTextContent !== null ? (
            <div className="max-h-[60vh] overflow-y-auto rounded-md border border-border bg-surface-subtle p-3 text-xs font-mono text-text-primary whitespace-pre-wrap leading-relaxed">
              {previewTextContent}
            </div>
          ) : previewKind === 'image' && previewBlobUrl ? (
            <div className="flex justify-center max-h-[60vh] overflow-hidden rounded-md border border-border bg-surface-subtle p-2">
              <img src={previewBlobUrl} alt={previewMeta?.filename ?? 'Attachment preview'} className="max-h-[55vh] object-contain rounded" />
            </div>
          ) : previewKind === 'pdf' && previewBlobUrl ? (
            <div className="h-[60vh] w-full rounded-md border border-border bg-surface-subtle">
              <iframe src={previewBlobUrl} className="w-full h-full rounded-md" title="PDF Preview" />
            </div>
          ) : (
            <div className="p-8 text-center space-y-3">
              <FileText className="h-10 w-10 text-text-muted mx-auto" />
              <p className="text-xs text-text-secondary">Direct in-browser visual preview not available for this media format.</p>
              {previewMeta && (
                <Button size="sm" onClick={() => handleDownloadAttachment(previewMeta)} className="gap-1.5 mx-auto">
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Decrypted File</span>
                </Button>
              )}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            {previewMeta && (
              <Button variant="outline" size="sm" onClick={() => handleDownloadAttachment(previewMeta)} className="gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" />
                <span>Save to Disk</span>
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={closePreview} className="text-xs">Close</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
