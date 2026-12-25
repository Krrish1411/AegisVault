import * as React from 'react';
import { Sun, Moon, Monitor, Shield, Download, Upload, Keyboard, Clock, KeyRound } from 'lucide-react';
import type { LockMode, StatusResponse, ThemeMode } from './types';

interface SettingsPanelProps {
  status: StatusResponse;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onOpenImport: () => void;
  onRefresh: () => void;
}

export function SettingsPanel({ status, theme, onThemeChange, onOpenImport, onRefresh }: SettingsPanelProps) {
  const [newPin, setNewPin] = React.useState('');
  const [pinMsg, setPinMsg] = React.useState('');
  const [exportPw, setExportPw] = React.useState('');
  const [exportMsg, setExportMsg] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const handleLockMode = async (mode: LockMode) => {
    await browser.runtime.sendMessage({ type: 'SET_PREFS', lockMode: mode });
    onRefresh();
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setPinMsg('');
    const res = (await browser.runtime.sendMessage({ type: 'SET_PIN', pin: newPin })) as { ok: boolean; error?: string };
    setBusy(false);
    if (!res.ok) {
      setPinMsg(res.error ?? 'Failed to set PIN');
      return;
    }
    setNewPin('');
    setPinMsg('Session PIN enabled (RAM-only, 5-try wipe).');
    onRefresh();
  };

  const handleClearPin = async () => {
    await browser.runtime.sendMessage({ type: 'CLEAR_PIN' });
    setPinMsg('Session PIN removed.');
    onRefresh();
  };

  const handleExportNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setExportMsg('');
    const res = (await browser.runtime.sendMessage({ type: 'EXPORT_BACKUP', backupPassword: exportPw })) as {
      ok: boolean;
      backupJson?: string;
      count?: number;
      error?: string;
    };
    setBusy(false);
    if (!res.ok || !res.backupJson) {
      setExportMsg(res.error ?? 'Nothing new to export.');
      return;
    }
    const blob = new Blob([res.backupJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegisvault-extension-merge-${new Date().toISOString().slice(0, 10)}.aegisvault`;
    a.click();
    URL.revokeObjectURL(url);
    setExportPw('');
    setExportMsg(`Exported ${res.count ?? 0} new login(s).`);
  };

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 520 }}>
      {/* Theme */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 12.5 }}>Appearance</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {[
            { id: 'dark' as const, label: 'Dark', icon: Moon },
            { id: 'light' as const, label: 'Light', icon: Sun },
            { id: 'system' as const, label: 'System', icon: Monitor },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`ext-btn${theme === id ? ' ext-btn-primary' : ''}`}
              onClick={() => onThemeChange(id)}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Lock */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Clock size={14} color="var(--accent-hover)" /> Auto-Lock Timer
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {[
            { id: '5m' as const, label: '5 min' },
            { id: '10m' as const, label: '10 min' },
            { id: 'every_fill' as const, label: 'Every Fill' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`ext-btn${status.lockMode === opt.id ? ' ext-btn-primary' : ''}`}
              onClick={() => void handleLockMode(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session PIN */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <KeyRound size={14} color="var(--accent-hover)" /> 6-Digit Session PIN
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
          {status.hasPin
            ? 'PIN is active in browser RAM (clears after 5 wrong tries or browser restart).'
            : 'Quick-unlock for this browser session without re-typing your Master Password.'}
        </div>
        <form onSubmit={(e) => void handleSetPin(e)} style={{ display: 'flex', gap: 6 }}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            className="ext-input mono"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit PIN…"
          />
          <button type="submit" className="ext-btn ext-btn-primary" disabled={busy || newPin.length !== 6}>
            {status.hasPin ? 'Update' : 'Enable'}
          </button>
          {status.hasPin && (
            <button type="button" className="ext-btn ext-btn-danger" onClick={() => void handleClearPin()}>
              Clear
            </button>
          )}
        </form>
        {pinMsg && <div style={{ fontSize: 11.5, color: 'var(--accent-hover)' }}>{pinMsg}</div>}
      </div>

      {/* Import / Export */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Shield size={14} color="var(--accent-hover)" /> Vault Backup & Import
        </div>
        <button type="button" className="ext-btn" onClick={onOpenImport}>
          <Upload size={13} /> Import / Replace Vault (Bitwarden, Proton, 1Pass, CSV, .aegisvault)
        </button>

        {(status.pendingCount ?? 0) > 0 && (
          <form onSubmit={(e) => void handleExportNew(e)} style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--warning)' }}>
              {status.pendingCount} login(s) added or changed here. Export a merge file to save them in AegisVault Desktop/Android.
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="password"
                className="ext-input"
                value={exportPw}
                onChange={(e) => setExportPw(e.target.value)}
                placeholder="Export password (12+ chars)…"
              />
              <button type="submit" className="ext-btn ext-btn-primary" disabled={busy}>
                <Download size={13} /> Export
              </button>
            </div>
            {exportMsg && <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{exportMsg}</div>}
          </form>
        )}
      </div>

      {/* Keyboard Shortcuts */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Keyboard size={14} color="var(--accent-hover)" /> Keyboard Shortcuts
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span style={{ color: 'var(--muted)' }}>Autofill current site</span>
          <span className="mono" style={{ padding: '1px 6px', borderRadius: 5, background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
            Ctrl+Shift+L
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span style={{ color: 'var(--muted)' }}>Open popup</span>
          <span className="mono" style={{ padding: '1px 6px', borderRadius: 5, background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
            Ctrl+Shift+Y
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
          Works in Brave or Chromium-based browsers & Firefox. Customize in browser extension shortcuts settings.
        </div>
      </div>
    </div>
  );
}
