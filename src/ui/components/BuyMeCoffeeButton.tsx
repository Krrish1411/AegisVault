import { cn } from '@/lib/utils';

export interface BuyMeCoffeeButtonProps {
  className?: string;
}

export function BuyMeCoffeeButton({ className }: BuyMeCoffeeButtonProps) {
  return (
    <a
      href="https://www.buymeacoffee.com/Krrish1411"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center justify-center gap-2.5 min-h-[44px] px-5 rounded-xl border-2 font-display text-sm font-bold',
        'shadow-[0_2px_0_#000000] hover:-translate-y-[1px] hover:shadow-[0_3px_0_#000000] active:translate-y-[1px] active:shadow-none transition-[transform,box-shadow] duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
        className
      )}
      style={{
        backgroundColor: '#FFDD00',
        color: '#000000',
        borderColor: '#000000',
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
        <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
        <line x1="6" y1="2" x2="6" y2="4" />
        <line x1="10" y1="2" x2="10" y2="4" />
        <line x1="14" y1="2" x2="14" y2="4" />
      </svg>
      <span>Buy me a coffee</span>
    </a>
  );
}
