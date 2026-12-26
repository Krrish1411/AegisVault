import { CreditCard, MapPin, Eye, EyeOff, Copy, Check } from 'lucide-react';
import { Badge } from '@/ui/primitives/Badge';
import { Button } from '@/ui/primitives/Button';
import { detectCardIssuer, maskAadhaar, maskCardNumber } from '@/domain/cards/cardHelpers';
import { formatAddress } from '@/domain/generator/burnerPersonaGenerator';
import type { AddressPayload, VaultItemEnvelope } from '@/domain/vault/types';

interface CardAndIdentityDetailSectionProps {
  item: VaultItemEnvelope;
  payload: Record<string, string>;
  revealedFields: Set<string>;
  copiedKey: string | null;
  toggleReveal: (fieldName: string) => void;
  copyToClipboard: (label: string, text: string, keyName: string) => void;
}

export function CardAndIdentityDetailSection({
  item,
  payload,
  revealedFields,
  copiedKey,
  toggleReveal,
  copyToClipboard,
}: CardAndIdentityDetailSectionProps) {
  return (
    <>
      {(item.type === 'credit_card' || item.type === 'debit_card') && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-gradient-to-br from-surface to-surface-subtle p-5 shadow-elevated space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-accent" />
                <span className="text-xs font-semibold uppercase text-text-muted">
                  {item.type.replace('_', ' ')}
                </span>
              </div>
              <Badge variant="accent" className="font-mono uppercase text-[11px]">
                {detectCardIssuer(payload.cardNumber ?? '')}
              </Badge>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-base sm:text-lg tracking-wider font-semibold text-text-primary">
                {revealedFields.has('cardNumber')
                  ? payload.cardNumber
                  : maskCardNumber(payload.cardNumber ?? '')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleReveal('cardNumber')}
                  className="p-1.5 text-text-muted hover:text-text-primary rounded hover:bg-surface"
                  title={revealedFields.has('cardNumber') ? 'Mask' : 'Reveal'}
                >
                  {revealedFields.has('cardNumber') ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('Card Number', payload.cardNumber ?? '', 'cardNumber')}
                  className="p-1.5 text-text-muted hover:text-text-primary rounded hover:bg-surface"
                  title="Copy card number"
                >
                  {copiedKey === 'cardNumber' ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-border/60">
              <div>
                <div className="text-[10px] text-text-muted uppercase">Cardholder</div>
                <div className="font-semibold text-text-primary tracking-wide">
                  {payload.cardholderName || '—'}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div>
                  <div className="text-[10px] text-text-muted uppercase">Expires</div>
                  <div className="font-mono font-semibold text-text-primary">
                    {payload.expiryMonth && payload.expiryYear
                      ? `${payload.expiryMonth}/${payload.expiryYear}`
                      : '—'}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-text-muted uppercase">CVV</div>
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-semibold text-text-primary">
                      {revealedFields.has('cvv') ? payload.cvv : '•••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleReveal('cvv')}
                      className="p-0.5 text-text-muted hover:text-text-primary"
                    >
                      {revealedFields.has('cvv') ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {payload.pin && (
            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-surface-subtle text-xs">
              <div>
                <span className="text-text-muted">ATM / Card PIN:</span>
                <span className="ml-2 font-mono font-bold text-text-primary">
                  {revealedFields.has('pin') ? payload.pin : '••••'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => toggleReveal('pin')} className="p-1 text-text-muted hover:text-text-primary">
                  {revealedFields.has('pin') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => copyToClipboard('Card PIN', payload.pin ?? '', 'pin')} className="p-1 text-text-muted hover:text-text-primary">
                  {copiedKey === 'pin' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {(item.type === 'address' || (item.type === 'identity' && (payload.addressLine1 || payload.address || payload.city))) && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-accent" />
              <span className="text-xs font-semibold uppercase text-text-muted">
                {payload.profileType === 'temporary' ? 'Burner / Disposable Persona' : 'Official / Real Profile'}
              </span>
            </div>
            <Badge variant={payload.profileType === 'temporary' ? 'accent' : 'success'}>
              {payload.profileType === 'temporary' ? 'Disposable Burner' : 'Official Identity'}
            </Badge>
          </div>

          <div className="p-3 rounded-lg border border-line bg-card flex items-start justify-between gap-3 shadow-xs">
            <div className="space-y-0.5 text-xs">
              {payload.fullName && <div className="font-bold text-ink">{payload.fullName}</div>}
              {payload.company && <div className="text-ink/65">{payload.company}</div>}
              {payload.addressLine1 && <div className="text-ink/90">{payload.addressLine1}</div>}
              {payload.addressLine2 && <div className="text-ink/75">{payload.addressLine2}</div>}
              {(payload.city || payload.state || payload.postalCode) && (
                <div className="text-ink/90">
                  {[payload.city, payload.state, payload.postalCode].filter(Boolean).join(', ')}
                </div>
              )}
              {payload.country && <div className="text-ink/70">{payload.country}</div>}
              {payload.address && !payload.addressLine1 && <div className="text-ink/90">{payload.address}</div>}
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const formatted = formatAddress(payload as unknown as AddressPayload);
                copyToClipboard('Full Formatted Address', formatted, 'fullAddress');
              }}
              className="gap-1.5 text-xs shrink-0 cursor-pointer h-8"
              title="Copy full multiline address"
            >
              {copiedKey === 'fullAddress' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              <span>Copy Address</span>
            </Button>
          </div>

          <div className="space-y-2 pt-1">
            {payload.phone && (
              <div className="flex items-center justify-between text-xs py-1 border-b border-border/50">
                <div>
                  <span className="text-[10px] text-text-muted uppercase block">Phone / Mobile</span>
                  <span className="font-mono font-medium text-text-primary">{payload.phone}</span>
                </div>
                <button type="button" onClick={() => copyToClipboard('Phone Number', payload.phone || '', 'phone')} className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface" title="Copy phone">
                  {copiedKey === 'phone' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}

            {payload.email && (
              <div className="flex items-center justify-between text-xs py-1 border-b border-border/50">
                <div>
                  <span className="text-[10px] text-text-muted uppercase block">Email / Alias</span>
                  <span className="font-medium text-accent">{payload.email}</span>
                </div>
                <button type="button" onClick={() => copyToClipboard('Email Alias', payload.email || '', 'email')} className="p-1 text-text-muted hover:text-text-primary rounded hover:bg-surface" title="Copy email">
                  {copiedKey === 'email' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}

            {payload.purpose && (
              <div className="text-xs py-1 text-text-secondary">
                <span className="text-[10px] text-text-muted uppercase block">Intended Purpose</span>
                <span>{payload.purpose}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {item.type === 'pan' && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">Income Tax Dept • PAN</span>
            <Badge variant="accent">PAN Card</Badge>
          </div>
          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[10px] text-text-muted uppercase">Permanent Account Number</div>
              <div className="font-mono text-base font-bold text-text-primary uppercase tracking-wider">
                {revealedFields.has('pan') ? payload.panNumber : `${(payload.panNumber ?? '').slice(0, 5)}••••${(payload.panNumber ?? '').slice(-1)}`}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => toggleReveal('pan')} className="p-1 text-text-muted hover:text-text-primary">
                {revealedFields.has('pan') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => copyToClipboard('PAN Number', payload.panNumber ?? '', 'pan')} className="p-1 text-text-muted hover:text-text-primary">
                {copiedKey === 'pan' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
            <div>
              <div className="text-[10px] text-text-muted">Name</div>
              <div className="font-medium text-text-primary">{payload.fullName || '—'}</div>
            </div>
            {payload.dateOfBirth && (
              <div>
                <div className="text-[10px] text-text-muted">DOB</div>
                <div className="font-medium text-text-primary">{payload.dateOfBirth}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {item.type === 'aadhaar' && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">Unique Identification Authority of India</span>
            <Badge variant="accent">Aadhaar</Badge>
          </div>
          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[10px] text-text-muted uppercase">Aadhaar Number</div>
              <div className="font-mono text-base font-bold text-text-primary tracking-wider">
                {revealedFields.has('aadhaar') ? payload.aadhaarNumber : maskAadhaar(payload.aadhaarNumber ?? '')}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => toggleReveal('aadhaar')} className="p-1 text-text-muted hover:text-text-primary">
                {revealedFields.has('aadhaar') ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => copyToClipboard('Aadhaar Number', payload.aadhaarNumber ?? '', 'aadhaar')} className="p-1 text-text-muted hover:text-text-primary">
                {copiedKey === 'aadhaar' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
            <div>
              <div className="text-[10px] text-text-muted">Name</div>
              <div className="font-medium text-text-primary">{payload.fullName || '—'}</div>
            </div>
            {payload.dateOfBirth && (
              <div>
                <div className="text-[10px] text-text-muted">DOB</div>
                <div className="font-medium text-text-primary">{payload.dateOfBirth}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {item.type === 'passport' && (
        <div className="p-4 rounded-xl border border-border bg-surface-subtle space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">Passport • {payload.country || 'International'}</span>
            <Badge variant="default">Passport</Badge>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] text-text-muted uppercase">Passport Number</div>
              <div className="font-mono text-base font-bold text-text-primary uppercase">
                {payload.passportNumber || '—'}
              </div>
            </div>
            <button type="button" onClick={() => copyToClipboard('Passport Number', payload.passportNumber ?? '', 'passport')} className="p-1 text-text-muted hover:text-text-primary">
              {copiedKey === 'passport' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
            <div>
              <div className="text-[10px] text-text-muted">Full Name</div>
              <div className="font-medium text-text-primary">{payload.fullName || '—'}</div>
            </div>
            {payload.expiryDate && (
              <div>
                <div className="text-[10px] text-text-muted">Expiry Date</div>
                <div className="font-medium text-text-primary">{payload.expiryDate}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
