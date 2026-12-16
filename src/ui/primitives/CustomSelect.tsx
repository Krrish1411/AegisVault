import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  color?: string;
  group?: string;
}

export interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SelectOption<T>[];
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  createAction?: {
    label: string;
    onClick: () => void;
  };
  'aria-label'?: string;
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  label,
  placeholder = 'Select an option…',
  disabled = false,
  className,
  searchable,
  searchPlaceholder = 'Filter options…',
  emptyLabel = 'No matching options',
  createAction,
  'aria-label': ariaLabel,
}: CustomSelectProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);
  const [menuPosition, setMenuPosition] = React.useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const labelId = React.useId();
  const listboxId = React.useId();

  const selectedOption = options.find((o) => o.value === value);
  const isSearchable = searchable ?? options.length > 8;

  const filteredOptions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q)) ||
        (opt.group && opt.group.toLowerCase().includes(q))
    );
  }, [options, query]);

  const updateMenuPosition = React.useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow;
    setMenuPosition({
      top: openUpward ? Math.max(12, rect.top - 6) : Math.min(window.innerHeight - 12, rect.bottom + 6),
      left: Math.max(8, rect.left),
      width: Math.max(rect.width, 220),
      openUpward,
    });
  }, []);

  React.useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    updateMenuPosition();
    const activeIdx = Math.max(
      0,
      filteredOptions.findIndex((o) => o.value === value)
    );
    setHighlightedIndex(activeIdx);

    if (isSearchable) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    const handleReposition = () => updateMenuPosition();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, updateMenuPosition, isSearchable, value, filteredOptions]);

  const selectOption = (opt: SelectOption<T>) => {
    onChange(opt.value);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0
      );
      return;
    }
    if (e.key === 'Enter' || (e.key === ' ' && !isSearchable)) {
      if (open && filteredOptions[highlightedIndex]) {
        e.preventDefault();
        selectOption(filteredOptions[highlightedIndex]!);
      } else if (!open && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        setOpen(true);
      }
    }
  };

  // Preserve group order for grouped rendering
  const groupedSections = React.useMemo(() => {
    const sections: { groupName: string | null; items: { opt: SelectOption<T>; flatIndex: number }[] }[] = [];
    const groupMap = new Map<string | null, { opt: SelectOption<T>; flatIndex: number }[]>();

    filteredOptions.forEach((opt, flatIndex) => {
      const key = opt.group ?? null;
      let list = groupMap.get(key);
      if (!list) {
        list = [];
        groupMap.set(key, list);
        sections.push({ groupName: key, items: list });
      }
      list.push({ opt, flatIndex });
    });

    return sections;
  }, [filteredOptions]);

  const floatingMenu =
    open && menuPosition && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            onKeyDown={handleKeyDown}
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              width: Math.min(menuPosition.width, window.innerWidth - 16),
              transform: menuPosition.openUpward ? 'translateY(-100%)' : undefined,
            }}
            className="vault-panel z-[90] rounded-2xl border border-border bg-surface p-1.5 shadow-modal backdrop-blur-md anim-pop flex flex-col max-h-72 overflow-hidden"
          >
            {isSearchable && (
              <div className="p-1.5 border-b border-border shrink-0">
                <div className="relative flex items-center">
                  <Search className="h-3.5 w-3.5 text-text-secondary absolute left-2.5 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="h-9 w-full rounded-xl border border-border bg-background pl-8 pr-3 text-[13px] text-ink placeholder:text-text-muted outline-none focus:border-accent"
                  />
                </div>
              </div>
            )}

            <div className="overflow-y-auto custom-scrollbar p-1 space-y-1 flex-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-[13px] text-text-secondary">
                  {emptyLabel}
                </div>
              ) : (
                groupedSections.map((section) => (
                  <div key={section.groupName ?? '_ungrouped'} className="space-y-0.5">
                    {section.groupName && (
                      <div className="px-2.5 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-text-muted font-mono">
                        {section.groupName}
                      </div>
                    )}
                    {section.items.map(({ opt, flatIndex }) => {
                      const isSelected = opt.value === value;
                      const isHighlighted = flatIndex === highlightedIndex;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHighlightedIndex(flatIndex)}
                          onClick={() => selectOption(opt)}
                          className={cn(
                            'w-full flex items-center justify-between gap-2.5 min-h-[40px] px-3 py-2 rounded-xl text-[13px] transition-colors text-left cursor-pointer',
                            isSelected
                              ? 'bg-accent/15 text-accent font-semibold border border-accent/30'
                              : isHighlighted
                                ? 'bg-surface-elevated text-ink'
                                : 'text-ink/85 hover:bg-surface-elevated hover:text-ink'
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {opt.color && (
                              <span
                                aria-hidden="true"
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: opt.color }}
                              />
                            )}
                            {opt.icon && <span className="shrink-0 text-text-secondary">{opt.icon}</span>}
                            <div className="min-w-0">
                              <div className="font-medium truncate">{opt.label}</div>
                              {opt.description && (
                                <div className="text-xs text-text-secondary truncate leading-snug">
                                  {opt.description}
                                </div>
                              )}
                            </div>
                          </div>
                          {isSelected && <Check className="h-4 w-4 text-accent shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {createAction && (
              <div className="pt-1 mt-1 border-t border-border shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    createAction.onClick();
                  }}
                  className="w-full flex items-center gap-2 min-h-[40px] px-3 py-2 rounded-xl text-[13px] font-semibold text-accent hover:bg-accent/10 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>{createAction.label}</span>
                </button>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className={cn('relative w-full space-y-1.5', className)}>
      {label && (
        <label id={labelId} className="text-[13px] font-semibold text-ink block">
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel ?? label}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={cn(
          'min-h-[44px] w-full flex items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-ink transition-all shadow-xs outline-none cursor-pointer select-none',
          'focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25',
          open && 'border-accent ring-2 ring-accent/25',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <div className="flex items-center gap-2.5 truncate">
          {selectedOption?.color && (
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.color }}
            />
          )}
          {selectedOption?.icon && (
            <span className="shrink-0 text-text-secondary">{selectedOption.icon}</span>
          )}
          <span className="truncate font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown
          className={cn(
            'h-4 w-4 text-text-secondary transition-transform duration-200 shrink-0',
            open && 'rotate-180'
          )}
        />
      </button>

      {floatingMenu}
    </div>
  );
}
