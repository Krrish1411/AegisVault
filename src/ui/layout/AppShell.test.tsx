import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

describe('AppShell Layout', () => {
  it('renders application branding and offline indicator', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route path="dashboard" element={<div>Dashboard Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getAllByText('AegisVault').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Private / Offline')).toBeInTheDocument();
    expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
  });

  it('renders primary navigation links', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route path="dashboard" element={<div>Dashboard Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getAllByText('Passwords')[0]).toBeInTheDocument();
    expect(screen.getByText('Banking')).toBeInTheDocument();
    expect(screen.getAllByText('Cards')[0]).toBeInTheDocument();

    // Advanced categories are tucked inside "More Vault Tools (6)" in Simple Mode
    expect(screen.queryByText('Identities')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /More Vault Tools \(6\)/i }));

    expect(screen.getByText('Identities')).toBeInTheDocument();
    expect(screen.getByText('Documents')).toBeInTheDocument();
    expect(screen.getByText('Secure Notes')).toBeInTheDocument();
    expect(screen.getAllByText('Security Center')[0] || screen.getByText('Security')).toBeInTheDocument();
  });
});
