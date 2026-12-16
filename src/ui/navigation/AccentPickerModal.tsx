import * as React from 'react';
import { Check, Contrast, Palette, RotateCcw, Sparkles } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { Badge } from '@/ui/primitives/Badge';
import { useUiStore } from '@/state/uiStore';
import {
  deriveAccessibleAccentTokens,
  hexToHsl,
  hslToHex,
  normalizeHex,
} from '@/lib/theme/contrastEngine';

export interface AccentPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CURATED_PRESETS = [
  { name: 'Luma Cyan', hex: '#0ea5e9' },
  { name: 'Proton Violet', hex: '#6d4aff' },
  { name: 'Linear Indigo', hex: '#5865f2' },
  { name: 'Botanical Emerald', hex: '#10b981' },
  { name: 'Amber Gold', hex: '#f59e0b' },
  { name: 'Crimson Rose', hex: '#f43f5e' },
] as const;

export function AccentPickerModal({ open, onOpenChange }: AccentPickerModalProps) {
  const theme = useUiStore((s) => s.theme);
  const customAccentHex = useUiStore((s) => s.customAccentHex);
  const highContrast = useUiStore((s) => s.highContrast);
  const setCustomAccentHex = useUiStore((s) => s.setCustomAccentHex);
  const setThemePalette = useUiStore((s) => s.setThemePalette);
  const setHighContrast = useUiStore((s) => s.setHighContrast);
  const addToast = useUiStore((s) => s.addToast);

  const [draftHex, setDraftHex] = React.useState(customAccentHex);
  const [hexInput, setHexInput] = React.useState(customAccentHex);
  const [draftHighContrast, setDraftHighContrast] = React.useState(highContrast);

  React.useEffect(() => {
    if (open) {
      setDraftHex(customAccentHex);
      setHexInput(customAccentHex);
      setDraftHighContrast(highContrast);
    }
  }, [open, customAccentHex, highContrast]);

  const effectiveMode: 'dark' | 'light' = React.useMemo(() => {
    if (theme === 'dark') return 'dark';
    if (theme === 'light') return 'light';
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'dark';
  }, [theme]);

  const derived = React.useMemo(
    () => deriveAccessibleAccentTokens(draftHex, effectiveMode, draftHighContrast),
    [draftHex, effectiveMode, draftHighContrast]
  );

  const hsl = React.useMemo(() => hexToHsl(draftHex), [draftHex]);

  const handleHexFieldChange = (raw: string) => {
    setHexInput(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      setDraftHex(normalized);
    }
  };

  const handleHueChange = (nextHue: number) => {
    const next = hslToHex({ h: nextHue, s: Math.max(hsl.s, 65), l: Math.max(35, Math.min(68, hsl.l)) });
    setDraftHex(next);
    setHexInput(next);
  };

  const handleSaturationChange = (nextSat: number) => {
    const next = hslToHex({ h: hsl.h, s: nextSat, l: hsl.l });
    setDraftHex(next);
    setHexInput(next);
  };

  const handleApply = () => {
    const normalized = normalizeHex(hexInput) ?? draftHex;
    setHighContrast(draftHighContrast);
    setCustomAccentHex(normalized);
    setThemePalette('custom');
    addToast({
      title: 'Custom Accent Applied',
      description: `Readability verified (${derived.grade} · ${derived.accentOnSurfaceRatio}:1).`,
      variant: 'success',
    });
    onOpenChange(false);
  };

  const handleReset = () => {
    setDraftHighContrast(false);
    setHighContrast(false);
    setThemePalette('cyan');
    addToast({
      title: 'Default Obsidian Cyan Restored',
      description: 'Switched back to Luma Cyan.',
    });
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Accent Color & Readability Engine"
      description="Pick any accent color. Our contrast engine automatically tunes text, button, and badge luminance so your vault stays crisp and legible."
      size="lg"
    >
      <div className="space-y-5 pt-2">
        {/* Curated Swatches */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary font-mono">
            Quick Presets
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CURATED_PRESETS.map((preset) => {
              const active = draftHex.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => {
                    setDraftHex(preset.hex);
                    setHexInput(preset.hex);
                  }}
                  className={`flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl border text-left text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-accent bg-accent/15 text-ink font-semibold'
                      : 'border-border bg-surface hover:border-border/80 text-text-secondary hover:text-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span className="truncate">{preset.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Color & Sliders */}
        <div className="vault-panel rounded-xl p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="flex items-center gap-3 cursor-pointer shrink-0">
              <input
                type="color"
                value={draftHex}
                onChange={(e) => {
                  setDraftHex(e.target.value);
                  setHexInput(e.target.value);
                }}
                aria-label="Pick custom accent color"
                className="h-11 w-14 rounded-xl border border-border bg-background p-1 cursor-pointer"
              />
              <span className="text-[13px] font-medium text-ink">Color Picker</span>
            </label>

            <div className="flex-1">
              <label htmlFor="custom-accent-hex" className="sr-only">
                Hex Color Code
              </label>
              <Input
                id="custom-accent-hex"
                value={hexInput}
                onChange={(e) => handleHexFieldChange(e.target.value)}
                placeholder="#0ea5e9"
                className="font-mono text-sm"
                maxLength={7}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-text-secondary">
                <span>Hue</span>
                <span className="font-mono tabular-nums">{hsl.h}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={359}
                value={hsl.h}
                onChange={(e) => handleHueChange(Number(e.target.value))}
                aria-label="Accent hue"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-text-secondary">
                <span>Saturation</span>
                <span className="font-mono tabular-nums">{hsl.s}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={hsl.s}
                onChange={(e) => handleSaturationChange(Number(e.target.value))}
                aria-label="Accent saturation"
              />
            </div>
          </div>

          {/* High-Contrast Toggle */}
          <label className="flex items-center justify-between gap-3 pt-3 border-t border-border cursor-pointer">
            <div className="flex items-start gap-2.5">
              <Contrast className="h-4 w-4 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="text-[13px] font-semibold text-ink">High-Contrast Readability Mode</div>
                <div className="text-xs text-text-secondary">
                  Boosts border definition, muted label brightness, and enforces ≥ 6.5:1 accent contrast.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={draftHighContrast}
              onChange={(e) => setDraftHighContrast(e.target.checked)}
              className="h-5 w-5 accent-[var(--accent)] rounded cursor-pointer shrink-0"
            />
          </label>
        </div>

        {/* Live Readability Preview */}
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{
            backgroundColor: effectiveMode === 'dark' ? '#090d16' : '#f8fafc',
            borderColor: draftHighContrast ? '#475569' : '#1e293b',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: effectiveMode === 'dark' ? '#f8fafc' : '#0f172a' }}>
              <Sparkles className="h-4 w-4" style={{ color: derived.accent }} />
              <span>Live Readability Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success" className="font-mono text-xs tabular-nums">
                WCAG {derived.grade} · {derived.accentOnSurfaceRatio}:1
              </Badge>
              {derived.wasAdjusted && (
                <span className="text-xs font-mono" style={{ color: derived.accent }}>
                  Auto-tuned for legibility
                </span>
              )}
            </div>
          </div>

          <div
            className="rounded-lg border p-3.5 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: effectiveMode === 'dark' ? '#111827' : '#ffffff',
              borderColor: draftHighContrast ? '#475569' : '#1e293b',
            }}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold"
                style={{
                  backgroundColor: derived.accent,
                  color: derived.accentForeground,
                }}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Primary Action</span>
              </span>
              <span
                className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: derived.accentSubtle,
                  color: derived.accent,
                  borderColor: `${derived.accent}55`,
                }}
              >
                2FA Enabled · 482 910
              </span>
            </div>
            <span className="text-xs font-mono tabular-nums" style={{ color: derived.accent }}>
              Button contrast {derived.foregroundOnAccentRatio}:1
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
          <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Luma Cyan</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleApply} className="gap-1.5">
              <Check className="h-3.5 w-3.5" />
              <span>Apply Accent</span>
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
