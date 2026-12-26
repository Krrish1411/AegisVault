import { Moon, Sun, Laptop, Palette, Contrast } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/ui/primitives/Card';
import { Button } from '@/ui/primitives/Button';
import { Badge } from '@/ui/primitives/Badge';
import type { ThemePalette, ToastItem } from '@/state/uiStore';
import type { ThemeMode } from '@/domain/vault/types';

interface AppearanceSettingsSectionProps {
  theme: ThemeMode;
  themePalette: ThemePalette;
  highContrast: boolean;
  customAccentHex: string | null;
  onThemeChange: (theme: ThemeMode) => void;
  onSetPalette: (palette: ThemePalette) => void;
  onOpenAccentPicker: () => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const PALETTE_OPTIONS = [
  { id: 'cyan', name: 'Luma Cyan', color: '#0ea5e9' },
  { id: 'proton', name: 'Proton Violet', color: '#6d4aff' },
  { id: 'indigo', name: 'Linear Indigo', color: '#5865f2' },
  { id: 'slate', name: 'Titanium Slate', color: '#38bdf8' },
  { id: 'amber', name: 'Sunset Amber', color: '#d97706' },
  { id: 'pine', name: 'Botanical Pine', color: '#12855a' },
] as const;

export function AppearanceSettingsSection({
  theme,
  themePalette,
  highContrast,
  customAccentHex,
  onThemeChange,
  onSetPalette,
  onOpenAccentPicker,
  addToast,
}: AppearanceSettingsSectionProps) {
  return (
    <Card className="vault-panel border-border bg-surface">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Appearance & Theming</CardTitle>
        <CardDescription className="text-xs">
          Choose your preferred visual theme and accent palette. Supports high-contrast light and dark modes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onThemeChange('dark')}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
              theme === 'dark'
                ? 'border-accent bg-accent/10 text-accent font-semibold'
                : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
            }`}
          >
            <Moon className="h-5 w-5" />
            <span>Dark</span>
          </button>

          <button
            type="button"
            onClick={() => onThemeChange('light')}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
              theme === 'light'
                ? 'border-accent bg-accent/10 text-accent font-semibold'
                : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
            }`}
          >
            <Sun className="h-5 w-5" />
            <span>Light</span>
          </button>

          <button
            type="button"
            onClick={() => onThemeChange('system')}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border p-4 text-xs font-medium transition-all ${
              theme === 'system'
                ? 'border-accent bg-accent/10 text-accent font-semibold'
                : 'border-border bg-surface-subtle text-text-secondary hover:text-text-primary'
            }`}
          >
            <Laptop className="h-5 w-5" />
            <span>System</span>
          </button>
        </div>

        {/* Theme Palette Chooser + Custom Accent Engine */}
        <div className="pt-3 border-t border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[13px] font-semibold text-ink">Theme Palette &amp; Readability Engine</label>
            <div className="flex items-center gap-2">
              {highContrast && (
                <Badge variant="accent" className="text-xs gap-1">
                  <Contrast className="h-3 w-3" />
                  <span>High Contrast Active</span>
                </Badge>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenAccentPicker}
                className="gap-1.5 text-[13px]"
              >
                <Palette className="h-3.5 w-3.5 text-accent" />
                <span>Custom Color Picker…</span>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PALETTE_OPTIONS.map((p) => {
              const isSelected = themePalette === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSetPalette(p.id as ThemePalette);
                    addToast({
                      title: 'Theme palette updated',
                      description: `Switched to ${p.name}.`,
                    });
                  }}
                  className={`flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border text-[13px] font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'border-accent bg-accent/15 text-accent font-bold shadow-xs'
                      : 'border-border bg-background/60 text-text-secondary hover:text-ink'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="truncate">{p.name}</span>
                </button>
              );
            })}
          </div>
          {themePalette === 'custom' && (
            <p className="text-[13px] text-text-secondary">
              Active custom accent: <code className="font-mono text-accent">{customAccentHex}</code> (auto-tuned for readability).
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
