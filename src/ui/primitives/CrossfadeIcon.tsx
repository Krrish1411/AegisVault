import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CrossfadeIconProps {
  active: boolean;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  className?: string;
}

export const CrossfadeIcon = React.memo(function CrossfadeIcon({
  active,
  activeIcon,
  inactiveIcon,
  className,
}: CrossfadeIconProps) {
  return (
    <span className={cn('relative inline-flex items-center justify-center', className)}>
      <span
        className={cn(
          'inline-flex transition-[opacity,transform] duration-150 ease-out',
          active ? 'opacity-100 scale-100' : 'opacity-0 scale-75 absolute inset-0 items-center justify-center pointer-events-none'
        )}
      >
        {activeIcon}
      </span>
      <span
        className={cn(
          'inline-flex transition-[opacity,transform] duration-150 ease-out',
          !active ? 'opacity-100 scale-100' : 'opacity-0 scale-75 absolute inset-0 items-center justify-center pointer-events-none'
        )}
      >
        {inactiveIcon}
      </span>
    </span>
  );
});
