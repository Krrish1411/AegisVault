import { ArrowUp, ArrowDown, GripVertical } from 'lucide-react';

export interface ReorderControlsProps {
  label: string;
  index: number;
  total: number;
  onMove: (index: number, delta: -1 | 1) => void;
}

export function ReorderControls({
  label,
  index,
  total,
  onMove,
}: ReorderControlsProps) {
  return (
    <div
      className="flex items-center gap-0.5 shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <span
        aria-hidden="true"
        className="hidden sm:inline-flex p-1 text-text-muted cursor-grab active:cursor-grabbing"
        title="Drag row to reorder"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        disabled={index === 0}
        onClick={(e) => {
          e.stopPropagation();
          onMove(index, -1);
        }}
        aria-label={`Move ${label} up`}
        title={`Move ${label} up`}
        className="min-h-[36px] min-w-[32px] sm:min-h-[28px] sm:min-w-[28px] flex items-center justify-center rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={index >= total - 1}
        onClick={(e) => {
          e.stopPropagation();
          onMove(index, 1);
        }}
        aria-label={`Move ${label} down`}
        title={`Move ${label} down`}
        className="min-h-[36px] min-w-[32px] sm:min-h-[28px] sm:min-w-[28px] flex items-center justify-center rounded-lg text-text-secondary hover:text-ink hover:bg-surface-elevated disabled:opacity-30 cursor-pointer"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
