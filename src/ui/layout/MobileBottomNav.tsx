import { NavLink } from 'react-router-dom';
import { Shield, Key, CreditCard, ShieldCheck, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

export function MobileBottomNav() {
  const tabs = [
    { to: '/dashboard', label: 'Vault', icon: Shield },
    { to: '/passwords', label: 'Logins', icon: Key },
    { to: '/cards', label: 'Cards', icon: CreditCard },
    { to: '/security-center', label: 'Security', icon: ShieldCheck },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 gap-1 border-t border-line bg-card/95 backdrop-blur-md px-1.5 pt-1.5 shadow-lg select-none"
      style={{ paddingBottom: 'calc(0.375rem + var(--safe-bottom, 0px))' }}
    >
      {tabs.map((tab) => {
        const IconComponent = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center min-w-0 min-h-[48px] px-1 py-1 rounded-xl text-[11px] font-medium transition-colors active:scale-95 touch-manipulation',
                isActive
                  ? 'text-accent font-bold bg-accent/15 border border-accent/25 shadow-xs'
                  : 'text-ink/60 hover:text-ink border border-transparent'
              )
            }
          >
            <IconComponent className="h-[18px] w-[18px] mb-0.5 shrink-0" />
            <span className="truncate max-w-full leading-tight">{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
