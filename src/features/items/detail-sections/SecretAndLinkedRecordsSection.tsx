import {
  Building2,
  Eye,
  EyeOff,
  Copy,
  Check,
  Paperclip,
  FileText,
  Download,
  Upload,
  X,
  Plus,
} from 'lucide-react';
import { Badge } from '@/ui/primitives/Badge';
import { Button } from '@/ui/primitives/Button';
import { TotpCardDisplay } from '../TotpCardDisplay';
import type {
  AttachmentMetadata,
  DocumentPayload,
  VaultItemEnvelope,
  VaultItemType,
} from '@/domain/vault/types';

interface SecretAndLinkedRecordsSectionProps {
  item: VaultItemEnvelope;
  payload: Record<string, string>;
  revealedFields: Set<string>;
  copiedKey: string | null;
  linkedAttachments: AttachmentMetadata[];
  linkedDocumentItems: VaultItemEnvelope[];
  linkedRelatedRecords: VaultItemEnvelope[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isUploadingAttachment: boolean;
  toggleReveal: (fieldName: string) => void;
  copyToClipboard: (label: string, text: string, keyName: string) => void;
  onQuickUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPreviewAttachment: (att: AttachmentMetadata) => void;
  onDownloadAttachment: (att: AttachmentMetadata) => void;
  onUnlinkAttachment: (attId: string) => void;
  onQuickAddLinked?: ((itemType: VaultItemType, bankAccountId: string) => void) | undefined;
}

export function SecretAndLinkedRecordsSection({
  item,
  payload,
  revealedFields,
  copiedKey,
  linkedAttachments,
  linkedDocumentItems,
  linkedRelatedRecords,
  fileInputRef,
  isUploadingAttachment,
  toggleReveal,
  copyToClipboard,
  onQuickUpload,
  onPreviewAttachment,
  onDownloadAttachment,
  onUnlinkAttachment,
  onQuickAddLinked,
}: SecretAndLinkedRecordsSectionProps) {
  return (
    <>
      {item.type === 'totp' && payload.secret && (
        <TotpCardDisplay
          secret={payload.secret}
          issuer={payload.issuer}
          account={payload.account}
          digits={payload.digits ? (Number(payload.digits) as 6 | 8) : 6}
          period={payload.period ? Number(payload.period) : 30}
          algorithm={(payload.algorithm as 'SHA1' | 'SHA256' | 'SHA512') || 'SHA1'}
          onCopy={(code) => copyToClipboard('TOTP Code', code, 'totp')}
          isCopied={copiedKey === 'totp'}
        />
      )}

      {item.type === 'wallet_seed' && payload.seedPhrase && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              BIP39 Mnemonic Seed • {payload.blockchain || 'Multi-Chain'}
            </span>
            <Badge variant="accent">Cold Wallet Seed</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-secondary">
              {payload.seedPhrase.trim().split(/\s+/).length} Words Phrase
            </span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => toggleReveal('seedPhrase')} className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface" title={revealedFields.has('seedPhrase') ? 'Mask Words' : 'Reveal Words'}>
                {revealedFields.has('seedPhrase') ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button type="button" onClick={() => copyToClipboard('Seed Phrase', payload.seedPhrase ?? '', 'seedPhrase')} className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface" title="Copy full seed phrase">
                {copiedKey === 'seedPhrase' ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
            {payload.seedPhrase.trim().split(/\s+/).map((word, idx) => (
              <div key={idx} className="flex items-center gap-1.5 p-2 rounded-md bg-surface border border-border text-xs font-mono">
                <span className="text-[10px] text-text-muted font-sans select-none">{idx + 1}.</span>
                <span className="font-semibold text-text-primary">
                  {revealedFields.has('seedPhrase') ? word : '••••'}
                </span>
              </div>
            ))}
          </div>
          {payload.passphrase && (
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface text-xs">
              <div>
                <span className="text-text-muted">Passphrase (25th word):</span>
                <span className="ml-2 font-mono font-bold text-text-primary">
                  {revealedFields.has('passphrase') ? payload.passphrase : '••••••••'}
                </span>
              </div>
              <button type="button" onClick={() => toggleReveal('passphrase')} className="p-1 text-text-muted hover:text-text-primary">
                {revealedFields.has('passphrase') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>
      )}

      {item.type === 'private_key' && payload.privateKey && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Cryptographic Private Key • {payload.keyType || 'secp256k1'}
            </span>
            <Badge variant="danger">Private Key</Badge>
          </div>
          <div className="flex items-center justify-between pt-1">
            <div className="font-mono text-xs font-bold text-text-primary break-all max-w-[280px]">
              {revealedFields.has('privateKey')
                ? payload.privateKey
                : `${payload.privateKey.slice(0, 6)}••••••••${payload.privateKey.slice(-4)}`}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => toggleReveal('privateKey')} className="p-1 text-text-muted hover:text-text-primary">
                {revealedFields.has('privateKey') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => copyToClipboard('Private Key', payload.privateKey ?? '', 'privateKey')} className="p-1 text-text-muted hover:text-text-primary">
                {copiedKey === 'privateKey' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          {payload.publicKeyOrAddress && (
            <div className="space-y-1 pt-1 border-t border-border text-xs">
              <div className="text-[10px] text-text-muted uppercase">Public Address</div>
              <div className="font-mono text-xs text-text-primary break-all">
                {payload.publicKeyOrAddress}
              </div>
            </div>
          )}
        </div>
      )}

      {payload.notes && (
        <div className="space-y-1">
          <span className="text-xs font-medium text-text-secondary">Encrypted Notes</span>
          <div className="rounded-md border border-border bg-surface-subtle p-3 text-xs text-text-primary whitespace-pre-wrap leading-relaxed">
            {payload.notes}
          </div>
        </div>
      )}

      {/* Linked Documents, Passbooks & Cancelled Cheques */}
      <div className="space-y-2.5 pt-2 border-t border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Paperclip className="h-4 w-4 text-accent" />
            <span className="text-xs font-semibold text-text-primary">
              Linked Documents & Cheques ({linkedAttachments.length + linkedDocumentItems.length})
            </span>
          </div>
          <div>
            <input type="file" ref={fileInputRef} onChange={onQuickUpload} className="hidden" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              isLoading={isUploadingAttachment}
              disabled={isUploadingAttachment}
              className="h-7 text-[11px] gap-1 px-2.5 cursor-pointer"
            >
              <Upload className="h-3 w-3" />
              <span>Attach File</span>
            </Button>
          </div>
        </div>

        {linkedAttachments.length === 0 && linkedDocumentItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-3 text-center bg-surface-subtle/50">
            <p className="text-[11px] text-text-muted">No files or documents attached to this record yet.</p>
            <p className="text-[10px] text-text-muted/80 mt-0.5">
              Attach a cancelled cheque photo, passbook scan, or PDF statement.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {linkedAttachments.map((att) => (
              <div key={att.id} className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-card hover:bg-surface-subtle transition-colors">
                <div className="flex items-center gap-2.5 min-w-0 truncate">
                  <div className="p-1.5 rounded-lg bg-surface-subtle border border-border shrink-0">
                    <FileText className="h-4 w-4 text-accent" />
                  </div>
                  <div className="min-w-0 truncate">
                    <div className="text-xs font-medium text-text-primary truncate">{att.filename}</div>
                    <div className="text-[10px] text-text-muted font-mono">
                      {(att.sizeBytes / 1024).toFixed(1)} KB • {new Date(att.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0 ml-2">
                  <Button variant="ghost" size="sm" onClick={() => onPreviewAttachment(att)} title="Preview document" className="h-7 w-7 p-0 cursor-pointer text-text-muted hover:text-text-primary">
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onDownloadAttachment(att)} title="Download decrypted document" className="h-7 w-7 p-0 cursor-pointer text-text-muted hover:text-text-primary">
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onUnlinkAttachment(att.id)} title="Unlink from this record" className="h-7 w-7 p-0 cursor-pointer text-text-muted hover:text-danger">
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            {linkedDocumentItems.map((doc) => {
              const docPayload = doc.payload as unknown as DocumentPayload;
              return (
                <div key={doc.id} className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-card">
                  <div className="flex items-center gap-2.5 min-w-0 truncate">
                    <div className="p-1.5 rounded-lg bg-surface-subtle border border-border shrink-0">
                      <FileText className="h-4 w-4 text-accent" />
                    </div>
                    <div className="min-w-0 truncate">
                      <div className="text-xs font-medium text-text-primary truncate">{doc.title}</div>
                      <div className="text-[10px] text-text-muted font-mono capitalize">
                        {(docPayload?.documentType ?? 'document').replace('_', ' ')}
                        {docPayload?.referenceNumber ? ` • #${docPayload.referenceNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">Linked Record</Badge>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Linked Banking & Cross-Item Records + Bank Hub Quick-Add */}
      {(linkedRelatedRecords.length > 0 || (item.type === 'bank_account' && onQuickAddLinked)) && (
        <div className="space-y-3 pt-4 border-t border-border">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5 font-mono">
              <Building2 className="h-3.5 w-3.5 text-accent" />
              <span>
                {item.type === 'bank_account'
                  ? `Linked Bank Sub-Records (${linkedRelatedRecords.length})`
                  : `Linked Accounts & Records (${linkedRelatedRecords.length})`}
              </span>
            </h4>
          </div>

          {item.type === 'bank_account' && onQuickAddLinked && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['bank_login', '+ NetBanking'],
                  ['debit_card', '+ Debit Card'],
                  ['credit_card', '+ Credit Card'],
                  ['upi', '+ UPI ID'],
                  ['upi_pin', '+ UPI PIN'],
                  ['atm_pin', '+ ATM PIN'],
                ] as const
              ).map(([subType, label]) => (
                <button
                  key={subType}
                  type="button"
                  onClick={() => onQuickAddLinked(subType, item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-accent/30 bg-accent/10 text-accent text-xs font-semibold hover:bg-accent/20 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>{label.replace('+ ', '')}</span>
                </button>
              ))}
            </div>
          )}

          {linkedRelatedRecords.length > 0 && (
            <div className="space-y-2">
              {linkedRelatedRecords.map((rel) => {
                const rp = (rel.payload ?? {}) as Record<string, string>;
                const subtitle =
                  rel.type === 'bank_account'
                    ? `${rp.bankName || 'Bank Account'}${rp.accountNumber ? ` •••• ${rp.accountNumber.slice(-4)}` : ''}`
                    : rp.username || rp.upiId || rel.type.replace(/_/g, ' ');
                return (
                  <div key={rel.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-background/60">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">{rel.title}</div>
                      <div className="text-xs text-text-secondary font-mono truncate capitalize">{subtitle}</div>
                    </div>
                    <Badge variant="accent" className="text-[11px] capitalize shrink-0">
                      {rel.type.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
