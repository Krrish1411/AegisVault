import {
  Shield,
  Clock,
  Clipboard,
  EyeOff,
  KeyRound,
  Fingerprint,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import { SquashSwitch } from '@/ui/primitives/SquashSwitch';
import { aegisBiometricClient } from '@/lib/native/biometrics';
import { appVaultService } from '@/application/services/AppVaultService';
import type { ToastItem } from '@/state/uiStore';

interface SecuritySettingsSectionProps {
  isAndroidNative: boolean;
  hasBiometric: boolean;
  biometricSupported: boolean;
  autofillEnabled: boolean;
  autofillSupported: boolean;
  autofillSyncedCount: number;
  autofillGenLength: number;
  autofillPrivacyMask: boolean;
  isResyncingAutofill: boolean;
  autoLockMinutes: number;
  lockOnVisibilityHidden: boolean;
  clipboardClearSeconds: number;
  onOpenVaultUpgrade: () => void;
  onOpenChangePassword: () => void;
  onToggleBiometric: () => void;
  onOpenAutofillSettings: () => void;
  onSetAutofillGenLength: (len: number) => void;
  onSetAutofillPrivacyMask: (next: boolean) => void;
  onResyncAutofill: () => void;
  onSetAutoLockMinutes: (val: number) => void;
  onSetClipboardClearSeconds: (val: number) => void;
  onSetLockOnVisibilityHidden: (enabled: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
}

export function SecuritySettingsSection({
  isAndroidNative,
  hasBiometric,
  biometricSupported,
  autofillEnabled,
  autofillSupported,
  autofillSyncedCount,
  autofillGenLength,
  autofillPrivacyMask,
  isResyncingAutofill,
  autoLockMinutes,
  lockOnVisibilityHidden,
  clipboardClearSeconds,
  onOpenVaultUpgrade,
  onOpenChangePassword,
  onToggleBiometric,
  onOpenAutofillSettings,
  onSetAutofillGenLength,
  onSetAutofillPrivacyMask,
  onResyncAutofill,
  onSetAutoLockMinutes,
  onSetClipboardClearSeconds,
  onSetLockOnVisibilityHidden,
  addToast,
}: SecuritySettingsSectionProps) {
  return (
    <>
      {/* Master Password & Recovery Card */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Master Password & Key Management</CardTitle>
          <CardDescription className="text-xs">
            Change your master password, check your recovery words, or make the vault harder to guess.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
            <div className="flex items-center gap-3 min-w-0">
              <KeyRound className="h-5 w-5 text-accent shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-text-primary">Master Passphrase</p>
                <p className="text-xs text-text-secondary">Opens this vault on this device</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenVaultUpgrade}
                className="text-xs gap-1.5 text-accent"
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Strengthen encryption</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenChangePassword}
                className="text-xs"
              >
                Change Password
              </Button>
            </div>
          </div>

          {/* Pure Biometric Unlock (Fingerprint / Face ID) */}
          {isAndroidNative && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex items-center gap-3">
                  <Fingerprint className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-xs font-semibold text-text-primary">Pure Biometric Unlock (Fingerprint / Face ID)</p>
                      <Badge variant={hasBiometric ? 'success' : 'secondary'} className="text-[10px] px-1.5 py-0.5">
                        {hasBiometric ? 'Active' : 'Disabled'}
                      </Badge>
                      <span className="text-[10px] text-accent font-medium">
                        {biometricSupported ? '• Hardware Ready' : '• Android Keystore Required'}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {hasBiometric
                        ? 'Hardware-grade biometric unlock active (BIOMETRIC_STRONG). Zero PINs needed.'
                        : biometricSupported
                          ? 'Unlock vault with fingerprint or 3D face recognition instead of typing full master password'
                          : 'Hardware biometric unlock is available on the native Android app with enrolled biometrics'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={hasBiometric ? 'outline' : 'default'}
                    onClick={onToggleBiometric}
                    disabled={!hasBiometric && !biometricSupported}
                    className="text-xs shrink-0"
                  >
                    {hasBiometric
                      ? 'Disable Biometrics'
                      : biometricSupported
                        ? 'Enable Biometrics'
                        : 'Android App Required'}
                  </Button>
                </div>
              </div>

              {/* Android System-Wide Autofill Service */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-border bg-surface-subtle">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-accent shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-xs font-semibold text-text-primary">System-Wide Android Autofill</p>
                      <Badge variant={autofillEnabled ? 'success' : 'secondary'} className="text-[10px] px-1.5 py-0.5">
                        {autofillEnabled ? 'Active' : 'Not Configured'}
                      </Badge>
                      <span className="text-[10px] text-accent font-medium">
                        {autofillSupported ? '• Engine Ready' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {autofillEnabled
                        ? 'AegisVault is your primary system autofill provider. Credentials fill in <5ms across apps and browsers.'
                        : 'Autofill logins across Chromium-based browsers, Firefox, and native Android apps directly from local SQLite database'}
                    </p>
                    <p className="text-[11px] font-mono text-text-secondary tabular-nums">
                      {autofillSyncedCount} logins indexed for Android Autofill
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                      <span className="text-[11px] text-text-secondary mr-1">
                        Autofill Password Generator Length:
                      </span>
                      {([12, 16, 20, 24, 32] as const).map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={async () => {
                            onSetAutofillGenLength(len);
                            await aegisBiometricClient.setAutofillGeneratorLength({ length: len });
                            addToast({
                              title: 'Generator Length Updated',
                              description: `Autofill generator set to ${len} characters.`,
                              variant: 'success',
                            });
                          }}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-semibold cursor-pointer border transition-colors ${
                            autofillGenLength === len
                              ? 'border-accent bg-accent text-accent-foreground'
                              : 'border-border bg-surface text-text-secondary hover:border-accent/50'
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-text-secondary bg-surface/70 border border-border rounded-md px-2.5 py-2 leading-relaxed mt-1.5">
                      <span className="font-semibold text-text-primary">Brave / Chromium Tip:</span> In your browser Settings → Autofill services, choose <span className="font-medium text-text-primary">Autofill using another service</span> for reliable 2-step logins. You can also add the <span className="font-medium text-text-primary">AegisVault</span> Quick Settings tile from Android&apos;s pull-down shade.
                    </p>
                    <div className="pt-2 space-y-1.5">
                      <p className="text-[11px] text-text-secondary leading-relaxed">
                        <span className="font-semibold text-text-primary">Quick Settings Tile:</span> Pull down Android&apos;s Quick Settings shade on any login screen and tap <span className="font-medium text-text-primary">AegisVault</span> to unlock and copy a password in 1 tap (useful when a browser hides the keyboard autofill bar).
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs gap-1.5"
                        onClick={async () => {
                          const res = await aegisBiometricClient.requestAddQuickTile();
                          if (res.status === 'added') {
                            addToast({
                              title: 'Quick Tile Added',
                              description: 'AegisVault is now in your Android Quick Settings shade.',
                              variant: 'success',
                            });
                          } else if (res.status === 'already_added') {
                            addToast({
                              title: 'Already Added',
                              description: 'The AegisVault tile is already in your Quick Settings shade.',
                              variant: 'default',
                            });
                          } else if (res.status === 'manual_required') {
                            addToast({
                              title: 'Add Manually (Android 12 or older)',
                              description: 'Pull down Quick Settings → tap Edit (pencil icon) → drag AegisVault into your active tiles.',
                              variant: 'default',
                            });
                          }
                        }}
                      >
                        Add AegisVault Quick Tile
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-border/50">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-text-primary">
                          Hide Account &amp; Email Until Unlocked
                        </p>
                        <p className="text-[11px] text-text-secondary">
                          Shows only &ldquo;Unlock AegisVault&rdquo; on your keyboard until Fingerprint/Face verification succeeds.
                        </p>
                      </div>
                      <SquashSwitch
                        size="sm"
                        checked={autofillPrivacyMask}
                        label="Hide Account and Email Until Unlocked"
                        onChange={async (next) => {
                          onSetAutofillPrivacyMask(next);
                          await aegisBiometricClient.setAutofillPrivacyMask({ enabled: next });
                          addToast({
                            title: next ? 'Privacy Mode Enabled' : 'Privacy Mode Disabled',
                            description: next
                              ? 'Keyboard chips will only show "Unlock AegisVault" until verified.'
                              : 'Account titles may appear on keyboard chips before verification.',
                            variant: 'success',
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={isResyncingAutofill}
                    onClick={onResyncAutofill}
                    className="text-xs shrink-0"
                  >
                    <span>Re-sync Now</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={onOpenAutofillSettings}
                    className="text-xs shrink-0 gap-1.5"
                  >
                    <span>Configure Autofill</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Session Safety & Inactivity Auto-Lock */}
      <Card className="vault-panel border-border bg-surface">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Session Safety & Auto-Lock</CardTitle>
          <CardDescription className="text-xs">
            Automatically lock vault and purge decrypted key material from memory when inactive.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Auto-Lock Inactivity Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-accent shrink-0" />
              <div>
                <p className="text-xs font-semibold text-text-primary">Inactivity Auto-Lock</p>
                <p className="text-xs text-text-secondary">Wipes decrypted memory session after idle time</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '1m', val: 1 },
                { label: '5m', val: 5 },
                { label: '10m', val: 10 },
                { label: '15m', val: 15 },
                { label: '30m', val: 30 },
                { label: 'Never', val: 0 },
              ].map((item) => (
                <Button
                  key={item.val}
                  size="sm"
                  variant={autoLockMinutes === item.val ? 'default' : 'outline'}
                  onClick={async () => {
                    onSetAutoLockMinutes(item.val);
                    try {
                      await appVaultService.updateSettings({ autoLockMinutes: item.val });
                    } catch {
                      // fallback if locked
                    }
                    addToast({
                      title: 'Auto-lock updated',
                      description:
                        item.val > 0
                          ? `Vault will lock after ${item.val} minutes of inactivity.`
                          : 'Auto-lock disabled.',
                    });
                  }}
                  className="h-8 px-2.5 text-xs"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Clipboard Auto-Clear Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border">
            <div className="flex items-center gap-3">
              <Clipboard className="h-5 w-5 text-accent shrink-0" />
              <div>
                <p className="text-xs font-semibold text-text-primary">Clipboard Auto-Clear</p>
                <p className="text-xs text-text-secondary">Wipes copied passwords and secrets from OS clipboard</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '10s', val: 10 },
                { label: '20s', val: 20 },
                { label: '30s (Default)', val: 30 },
                { label: '60s', val: 60 },
                { label: 'Never', val: 0 },
              ].map((item) => (
                <Button
                  key={item.val}
                  size="sm"
                  variant={clipboardClearSeconds === item.val ? 'default' : 'outline'}
                  onClick={async () => {
                    onSetClipboardClearSeconds(item.val);
                    try {
                      await appVaultService.updateSettings({ clearClipboardSeconds: item.val });
                    } catch {
                      // fallback if locked
                    }
                    addToast({
                      title: 'Clipboard timeout updated',
                      description:
                        item.val > 0
                          ? `Copied secrets will auto-clear in ${item.val} seconds.`
                          : 'Clipboard auto-clear disabled.',
                    });
                  }}
                  className="h-8 px-2.5 text-xs"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Lock on Visibility Change Toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
            <div className="flex items-center gap-3">
              <EyeOff className="h-5 w-5 text-accent shrink-0" />
              <div>
                <p className="text-xs font-semibold text-text-primary">Lock on Tab Switch / Window Blur</p>
                <p className="text-xs text-text-secondary">
                  Immediately locks the vault when you switch browser tabs or minimize window
                </p>
              </div>
            </div>

            <SquashSwitch
              checked={lockOnVisibilityHidden}
              label="Lock on tab switch or window blur"
              onChange={async (enabled) => {
                onSetLockOnVisibilityHidden(enabled);
                try {
                  await appVaultService.updateSettings({ lockOnVisibilityHidden: enabled });
                } catch {
                  // fallback if locked
                }
                addToast({
                  title: 'Visibility protection updated',
                  description: enabled
                    ? 'Vault will lock immediately when switching tabs or minimizing.'
                    : 'Tab switch locking disabled.',
                });
              }}
            />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
