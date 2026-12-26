import {
  Building2,
  Eye,
  EyeOff,
  Copy,
  Check,
  Globe,
  ShieldCheck,
  Smartphone,
  History,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Badge } from '@/ui/primitives/Badge';
import { Button } from '@/ui/primitives/Button';
import type { BankAccountPayload } from '@/domain/vault/types';

interface BankAccountDetailSectionProps {
  bankPayload: BankAccountPayload;
  revealedFields: Set<string>;
  copiedKey: string | null;
  showMpinHistory: boolean;
  isRestoringMpin: boolean;
  toggleReveal: (fieldName: string) => void;
  copyToClipboard: (label: string, text: string, keyName: string) => void;
  onToggleMpinHistory: () => void;
  onRestoreMpin: (pin: string) => void;
}

export function BankAccountDetailSection({
  bankPayload,
  revealedFields,
  copiedKey,
  showMpinHistory,
  isRestoringMpin,
  toggleReveal,
  copyToClipboard,
  onToggleMpinHistory,
  onRestoreMpin,
}: BankAccountDetailSectionProps) {
  return (
    <div className="space-y-4">
      {/* Primary Account Card */}
      <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-text-primary flex items-center gap-1.5">
            <Building2 className="h-4 w-4 text-accent" />
            <span>{bankPayload.bankName || 'Bank Account'}</span>
          </span>
          <Badge variant="outline" className="capitalize">{bankPayload.accountType || 'Savings'}</Badge>
        </div>

        <div className="space-y-1">
          <div className="text-[10px] text-text-muted uppercase tracking-wider">Account Holder</div>
          <div className="text-xs font-semibold text-text-primary">{bankPayload.accountHolderName || '—'}</div>
        </div>

        {/* Account Number with Mask / Reveal */}
        <div className="space-y-1 pt-2 border-t border-border">
          <div className="text-[10px] text-text-muted uppercase tracking-wider">Account Number</div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-text-primary tracking-wide">
              {revealedFields.has('accountNumber')
                ? bankPayload.accountNumber
                : `•••• •••• ${(bankPayload.accountNumber || '').slice(-4)}`}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleReveal('accountNumber')}
                className="p-1.5 text-text-muted hover:text-text-primary rounded hover:bg-surface"
                title={revealedFields.has('accountNumber') ? 'Mask' : 'Reveal'}
              >
                {revealedFields.has('accountNumber') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => copyToClipboard('Account Number', bankPayload.accountNumber || '', 'accountNumber')}
                className="p-1.5 text-text-muted hover:text-text-primary rounded hover:bg-surface"
                title="Copy account number"
              >
                {copiedKey === 'accountNumber' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* IFSC & Branch & CIF Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
          {bankPayload.ifscCode && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/70">
              <div>
                <div className="text-[10px] text-text-muted uppercase">IFSC Code</div>
                <div className="font-mono font-bold text-text-primary uppercase">{bankPayload.ifscCode}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('IFSC Code', bankPayload.ifscCode || '', 'ifsc')}
                className="p-1 text-text-muted hover:text-text-primary rounded"
                title="Copy IFSC"
              >
                {copiedKey === 'ifsc' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          {bankPayload.branchName && (
            <div className="p-2 rounded-lg bg-surface border border-border/70">
              <div className="text-[10px] text-text-muted uppercase">Branch</div>
              <div className="font-medium text-text-primary truncate">{bankPayload.branchName}</div>
            </div>
          )}

          {bankPayload.customerId && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/70">
              <div>
                <div className="text-[10px] text-text-muted uppercase">CIF / Customer ID</div>
                <div className="font-mono font-semibold text-text-primary">{bankPayload.customerId}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('Customer ID', bankPayload.customerId || '', 'customerId')}
                className="p-1 text-text-muted hover:text-text-primary rounded"
                title="Copy CIF / Customer ID"
              >
                {copiedKey === 'customerId' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          {bankPayload.routingNumber && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/70">
              <div>
                <div className="text-[10px] text-text-muted uppercase">Routing Number</div>
                <div className="font-mono font-semibold text-text-primary">{bankPayload.routingNumber}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('Routing Number', bankPayload.routingNumber || '', 'routingNumber')}
                className="p-1 text-text-muted hover:text-text-primary rounded"
              >
                {copiedKey === 'routingNumber' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          {bankPayload.iban && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/70 col-span-1 sm:col-span-2">
              <div className="overflow-hidden">
                <div className="text-[10px] text-text-muted uppercase">IBAN</div>
                <div className="font-mono font-semibold text-text-primary truncate">{bankPayload.iban}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('IBAN', bankPayload.iban || '', 'iban')}
                className="p-1 text-text-muted hover:text-text-primary rounded shrink-0 ml-1"
              >
                {copiedKey === 'iban' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          {bankPayload.swiftBic && (
            <div className="flex items-center justify-between p-2 rounded-lg bg-surface border border-border/70">
              <div>
                <div className="text-[10px] text-text-muted uppercase">SWIFT / BIC</div>
                <div className="font-mono font-semibold text-text-primary uppercase">{bankPayload.swiftBic}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('SWIFT / BIC', bankPayload.swiftBic || '', 'swiftBic')}
                className="p-1 text-text-muted hover:text-text-primary rounded"
              >
                {copiedKey === 'swiftBic' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Net Banking Credentials */}
      {(bankPayload.netBankingUserId || bankPayload.netBankingPassword) && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-primary flex items-center gap-1.5 uppercase tracking-wider">
              <Globe className="h-4 w-4 text-accent" />
              <span>Net Banking Credentials</span>
            </span>
            <Badge variant="accent" className="text-[10px]">Portal Login</Badge>
          </div>

          {bankPayload.netBankingUserId && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div>
                <div className="text-[10px] text-text-muted uppercase">Net Banking User ID / Username</div>
                <div className="font-mono font-semibold text-text-primary">{bankPayload.netBankingUserId}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('Net Banking User ID', bankPayload.netBankingUserId || '', 'netBankingUserId')}
                className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface-subtle"
                title="Copy User ID"
              >
                {copiedKey === 'netBankingUserId' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}

          {bankPayload.netBankingPassword && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div>
                <div className="text-[10px] text-text-muted uppercase">Net Banking Login Password</div>
                <div className="font-mono font-semibold text-text-primary">
                  {revealedFields.has('netBankingPassword') ? bankPayload.netBankingPassword : '••••••••••••'}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleReveal('netBankingPassword')}
                  className="p-1 text-text-muted hover:text-text-primary rounded"
                  title={revealedFields.has('netBankingPassword') ? 'Mask' : 'Reveal'}
                >
                  {revealedFields.has('netBankingPassword') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('Net Banking Password', bankPayload.netBankingPassword || '', 'netBankingPassword')}
                  className="p-1 text-text-muted hover:text-text-primary rounded"
                  title="Copy Password"
                >
                  {copiedKey === 'netBankingPassword' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* High-Security Banking Passwords */}
      {(bankPayload.profilePassword || bankPayload.transactionPassword) && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-primary flex items-center gap-1.5 uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4 text-warning" />
              <span>High-Security Banking Passwords</span>
            </span>
            <Badge variant="warning" className="text-[10px]">Sensitive</Badge>
          </div>

          {bankPayload.profilePassword && (
            <div className="space-y-1 p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Profile Password (SBI / Beneficiary)</div>
                  <div className="text-[10px] text-text-muted">Required to add payees & change bank limits</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleReveal('profilePassword')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title={revealedFields.has('profilePassword') ? 'Mask' : 'Reveal'}
                  >
                    {revealedFields.has('profilePassword') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('Profile Password', bankPayload.profilePassword || '', 'profilePassword')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title="Copy Profile Password"
                  >
                    {copiedKey === 'profilePassword' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div className="font-mono font-semibold text-text-primary pt-1">
                {revealedFields.has('profilePassword') ? bankPayload.profilePassword : '••••••••••••'}
              </div>
            </div>
          )}

          {bankPayload.transactionPassword && (
            <div className="space-y-1 p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Transaction Password</div>
                  <div className="text-[10px] text-text-muted">Required for authorizing high-value transfers</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleReveal('transactionPassword')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title={revealedFields.has('transactionPassword') ? 'Mask' : 'Reveal'}
                  >
                    {revealedFields.has('transactionPassword') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('Transaction Password', bankPayload.transactionPassword || '', 'transactionPassword')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title="Copy Transaction Password"
                  >
                    {copiedKey === 'transactionPassword' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div className="font-mono font-semibold text-text-primary pt-1">
                {revealedFields.has('transactionPassword') ? bankPayload.transactionPassword : '••••••••••••'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Banking & PINs */}
      {(bankPayload.mpin || bankPayload.atmPin || bankPayload.upiId) && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-primary flex items-center gap-1.5 uppercase tracking-wider">
              <Smartphone className="h-4 w-4 text-accent" />
              <span>Mobile Banking & PINs</span>
            </span>
            <Badge variant="outline" className="text-[10px]">PIN Codes</Badge>
          </div>

          {bankPayload.mpin && (
            <div className="space-y-2 p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Active MPIN (Mobile PIN)</div>
                  <div className="font-mono text-base font-bold text-text-primary tracking-widest pt-0.5">
                    {revealedFields.has('mpin') ? bankPayload.mpin : '••••••'}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleReveal('mpin')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title={revealedFields.has('mpin') ? 'Mask' : 'Reveal'}
                  >
                    {revealedFields.has('mpin') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('MPIN', bankPayload.mpin || '', 'mpin')}
                    className="p-1 text-text-muted hover:text-text-primary rounded"
                    title="Copy MPIN"
                  >
                    {copiedKey === 'mpin' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {bankPayload.mpinHistory && bankPayload.mpinHistory.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={onToggleMpinHistory}
                    className="w-full flex items-center justify-between py-1 px-2 text-[11px] font-medium text-accent hover:bg-accent/10 rounded transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <History className="h-3 w-3" />
                      <span>
                        {showMpinHistory ? 'Hide MPIN Revision History' : `View MPIN History (${bankPayload.mpinHistory.length} previous)`}
                      </span>
                    </span>
                    {showMpinHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  {showMpinHistory && (
                    <div className="mt-2 space-y-1.5 pt-1">
                      <div className="text-[10px] text-text-muted">Previous MPINs changed over time:</div>
                      {bankPayload.mpinHistory.map((entry) => {
                        const fieldKey = `mpin_hist_${entry.id}`;
                        const isRevealed = revealedFields.has(fieldKey);
                        return (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between p-2 rounded bg-surface-subtle border border-border text-[11px]"
                          >
                            <div>
                              <div className="text-[9px] text-text-muted">
                                Replaced {new Date(entry.archivedAt).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                              <div className="font-mono font-semibold tracking-wider text-text-secondary">
                                {isRevealed ? entry.pin : '••••••'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleReveal(fieldKey)}
                                className="p-1 text-text-muted hover:text-text-primary rounded"
                                title={isRevealed ? 'Mask' : 'Reveal'}
                              >
                                {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => copyToClipboard('Historic MPIN', entry.pin, fieldKey)}
                                className="p-1 text-text-muted hover:text-text-primary rounded"
                                title="Copy historic PIN"
                              >
                                {copiedKey === fieldKey ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
                              </button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => onRestoreMpin(entry.pin)}
                                disabled={isRestoringMpin}
                                className="h-6 px-1.5 text-[10px] gap-1 text-accent hover:bg-accent/10"
                                title="Restore this PIN as active MPIN"
                              >
                                <RotateCcw className="h-2.5 w-2.5" />
                                <span>Restore</span>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {bankPayload.atmPin && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div>
                <div className="text-[10px] text-text-muted uppercase font-semibold">ATM / Card PIN</div>
                <div className="font-mono font-bold text-base text-text-primary tracking-widest pt-0.5">
                  {revealedFields.has('atmPin') ? bankPayload.atmPin : '••••'}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleReveal('atmPin')}
                  className="p-1 text-text-muted hover:text-text-primary rounded"
                  title={revealedFields.has('atmPin') ? 'Mask' : 'Reveal'}
                >
                  {revealedFields.has('atmPin') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('ATM PIN', bankPayload.atmPin || '', 'atmPin')}
                  className="p-1 text-text-muted hover:text-text-primary rounded"
                  title="Copy ATM PIN"
                >
                  {copiedKey === 'atmPin' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}

          {bankPayload.upiId && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border text-xs">
              <div>
                <div className="text-[10px] text-text-muted uppercase font-semibold">UPI ID / VPA</div>
                <div className="font-mono font-semibold text-accent">{bankPayload.upiId}</div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('UPI ID', bankPayload.upiId || '', 'upiId')}
                className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface-subtle"
                title="Copy UPI ID"
              >
                {copiedKey === 'upiId' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
