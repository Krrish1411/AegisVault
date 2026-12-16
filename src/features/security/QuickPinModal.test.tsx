import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QuickPinModal } from './QuickPinModal';
import { appVaultService } from '@/application/services/AppVaultService';

describe('QuickPinModal Security Hardening', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders disabled notice and purges legacy Quick PIN from localStorage', () => {
    localStorage.setItem('aegisvault_quick_pin_v1', JSON.stringify({ version: 2, wrappedKey: 'legacy' }));

    render(<QuickPinModal open={true} onOpenChange={vi.fn()} />);

    expect(screen.getByText('Web Quick PIN Disabled')).toBeInTheDocument();
    expect(localStorage.getItem('aegisvault_quick_pin_v1')).toBeNull();
    expect(appVaultService.hasQuickPin()).toBe(false);
  });
});
