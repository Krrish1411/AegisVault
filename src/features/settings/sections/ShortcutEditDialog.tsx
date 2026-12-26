import { RotateCcw } from 'lucide-react';
import { Dialog } from '@/ui/primitives/Dialog';
import { Button } from '@/ui/primitives/Button';
import { Input } from '@/ui/primitives/Input';
import { formatShortcut, type ShortcutAction } from '@/domain/shortcuts/shortcutEngine';

interface ShortcutEditDialogProps {
  editingShortcut: ShortcutAction | null;
  newKeyString: string;
  onClose: () => void;
  onChangeKey: (val: string) => void;
  onSave: () => void;
}

export function ShortcutEditDialog({
  editingShortcut,
  newKeyString,
  onClose,
  onChangeKey,
  onSave,
}: ShortcutEditDialogProps) {
  return (
    <Dialog
      open={Boolean(editingShortcut)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Customize Shortcut: ${editingShortcut?.title ?? ''}`}
      description="Press keys in the input box or type key combinations like mod, alt, ctrl, and shift."
    >
      <div className="space-y-4 pt-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-text-primary">Key Combination</label>
          <Input
            value={newKeyString}
            onChange={(e) => onChangeKey(e.target.value.toLowerCase())}
            placeholder="e.g. mod+k, alt+1, mod+shift+g"
            onKeyDown={(e) => {
              if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
              e.preventDefault();
              const parts: string[] = [];
              if (e.metaKey || e.ctrlKey) parts.push('mod');
              if (e.altKey) parts.push('alt');
              if (e.shiftKey) parts.push('shift');
              parts.push(e.key.toLowerCase());
              onChangeKey(parts.join('+'));
            }}
          />
          <p className="text-[11px] text-text-muted">
            Press any combination directly in the input above, or type manually (e.g. mod+k, alt+3).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] text-text-muted">Preview:</span>
          <div className="flex items-center gap-1">
            {formatShortcut(newKeyString || 'mod+k').map((k, i) => (
              <kbd
                key={i}
                className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-md border border-line bg-moss px-2 font-mono text-xs font-bold text-ink shadow-xs"
              >
                {k}
              </kbd>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-line">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => editingShortcut && onChangeKey(editingShortcut.defaultKey)}
            className="text-xs gap-1 text-ink/70"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Use Default ({editingShortcut?.defaultKey})</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button size="sm" onClick={onSave} className="text-xs">
              Save Shortcut
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
