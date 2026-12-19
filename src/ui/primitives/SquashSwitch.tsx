import React from 'react';

export interface SquashSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  label?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const SquashSwitch: React.FC<SquashSwitchProps> = ({
  checked,
  onChange,
  id,
  label,
  disabled = false,
  size = 'md',
  className = '',
}) => {
  const [pressed, setPressed] = React.useState(false);

  const trackDims = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const thumbDims = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const translateOn = size === 'sm' ? 'translate-x-4' : 'translate-x-5';

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onPointerDown={() => !disabled && setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={() => !disabled && onChange(!checked)}
      className={`group relative inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50 ${trackDims} ${
        checked ? 'bg-accent' : 'bg-line/80 dark:bg-white/15'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        style={{
          transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
        className={`pointer-events-none inline-block rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 will-change-transform motion-reduce:transition-none ${thumbDims} ${
          checked ? translateOn : 'translate-x-0'
        } ${pressed ? 'scale-x-[1.22] scale-y-[0.86]' : 'scale-100'}`}
      />
    </button>
  );
};
