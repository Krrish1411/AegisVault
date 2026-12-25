import * as React from 'react';
import { RefreshCw, Copy, Check, ArrowRight } from 'lucide-react';
import { generatePassword, generatePassphrase } from '@aegis/domain/generator/secretGenerator';

interface GeneratorPanelProps {
  onUsePassword?: (password: string) => void;
  onCopy: (value: string, key: string) => void;
  copiedKey: string | null;
}

export function GeneratorPanel({ onUsePassword, onCopy, copiedKey }: GeneratorPanelProps) {
  const [mode, setMode] = React.useState<'password' | 'passphrase'>('password');
  const [length, setLength] = React.useState(20);
  const [uppercase, setUppercase] = React.useState(true);
  const [lowercase, setLowercase] = React.useState(true);
  const [numbers, setNumbers] = React.useState(true);
  const [symbols, setSymbols] = React.useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = React.useState(true);

  const [wordCount, setWordCount] = React.useState(5);
  const [separator, setSeparator] = React.useState('-');
  const [capitalize, setCapitalize] = React.useState(true);
  const [includeNumber, setIncludeNumber] = React.useState(true);

  const [secret, setSecret] = React.useState('');
  const [strength, setStrength] = React.useState<'weak' | 'fair' | 'good' | 'strong' | 'very_strong'>('strong');
  const [entropyBits, setEntropyBits] = React.useState(0);

  const regenerate = React.useCallback(() => {
    if (mode === 'password') {
      const hasAny = uppercase || lowercase || numbers || symbols;
      const res = generatePassword({
        length,
        uppercase: hasAny ? uppercase : true,
        lowercase: hasAny ? lowercase : true,
        numbers: hasAny ? numbers : true,
        symbols: hasAny ? symbols : false,
        excludeAmbiguous,
      });
      setSecret(res.secret);
      setStrength(res.strength);
      setEntropyBits(Math.round(res.entropyBits));
    } else {
      const res = generatePassphrase({
        wordCount,
        separator,
        capitalize: capitalize ? 'first' : 'none',
        includeNumber,
      });
      setSecret(res.secret);
      setStrength(res.strength);
      setEntropyBits(Math.round(res.entropyBits));
    }
  }, [mode, length, uppercase, lowercase, numbers, symbols, excludeAmbiguous, wordCount, separator, capitalize, includeNumber]);

  React.useEffect(() => {
    regenerate();
  }, [regenerate]);

  const strengthMeta = {
    weak: { label: 'Weak', color: 'var(--danger)', pct: 25 },
    fair: { label: 'Fair', color: 'var(--warning)', pct: 48 },
    good: { label: 'Good', color: 'var(--accent)', pct: 70 },
    strong: { label: 'Strong', color: 'var(--success)', pct: 86 },
    very_strong: { label: 'Very Strong', color: 'var(--success)', pct: 100 },
  }[strength];

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 520 }}>
      <div className="ext-pill-row" role="tablist" aria-label="Generator mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          className={`ext-pill${mode === 'password' ? ' active' : ''}`}
          onClick={() => setMode('password')}
        >
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'passphrase'}
          className={`ext-pill${mode === 'passphrase' ? ' active' : ''}`}
          onClick={() => setMode('passphrase')}
        >
          Passphrase
        </button>
      </div>

      {/* Output Box */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          className="mono"
          style={{
            fontSize: mode === 'passphrase' ? 14 : 15,
            fontWeight: 600,
            wordBreak: 'break-all',
            lineHeight: 1.5,
            minHeight: 44,
          }}
        >
          {secret}
        </div>

        {/* Strength bar */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
            <span style={{ fontWeight: 700, color: strengthMeta.color }}>{strengthMeta.label}</span>
            <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{entropyBits} bits entropy</span>
          </div>
          <div style={{ height: 5, borderRadius: 999, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${strengthMeta.pct}%`,
                height: '100%',
                background: strengthMeta.color,
                transition: 'width 180ms ease',
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ext-btn" onClick={regenerate}>
            <RefreshCw size={13} /> Regenerate
          </button>
          <button
            type="button"
            className="ext-btn ext-btn-primary"
            style={{ flex: 1 }}
            onClick={() => onCopy(secret, 'gen')}
          >
            {copiedKey === 'gen' ? <Check size={13} /> : <Copy size={13} />}
            {copiedKey === 'gen' ? 'Copied (30s clear)' : 'Copy'}
          </button>
          {onUsePassword && (
            <button
              type="button"
              className="ext-btn"
              onClick={() => onUsePassword(secret)}
            >
              Use <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="ext-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {mode === 'password' ? (
          <>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ fontWeight: 600 }}>Length</span>
                <span className="mono" style={{ color: 'var(--accent-hover)', fontWeight: 700 }}>{length}</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
                aria-label="Password length"
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <ToggleCheck label="Uppercase (A–Z)" checked={uppercase} onChange={setUppercase} />
              <ToggleCheck label="Lowercase (a–z)" checked={lowercase} onChange={setLowercase} />
              <ToggleCheck label="Numbers (0–9)" checked={numbers} onChange={setNumbers} />
              <ToggleCheck label="Symbols (!@#$)" checked={symbols} onChange={setSymbols} />
            </div>
            <ToggleCheck label="Avoid ambiguous (l, 1, O, 0)" checked={excludeAmbiguous} onChange={setExcludeAmbiguous} />
          </>
        ) : (
          <>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ fontWeight: 600 }}>Words</span>
                <span className="mono" style={{ color: 'var(--accent-hover)', fontWeight: 700 }}>{wordCount}</span>
              </div>
              <input
                type="range"
                min={3}
                max={8}
                value={wordCount}
                onChange={(e) => setWordCount(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
                aria-label="Passphrase word count"
              />
            </div>
            <div>
              <span className="ext-label">Separator</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { label: 'Hyphen (-)', value: '-' },
                  { label: 'Dot (.)', value: '.' },
                  { label: 'Underscore (_)', value: '_' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`ext-pill${separator === opt.value ? ' active' : ''}`}
                    onClick={() => setSeparator(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 16 }}>
              <ToggleCheck label="Capitalize" checked={capitalize} onChange={setCapitalize} />
              <ToggleCheck label="Include number" checked={includeNumber} onChange={setIncludeNumber} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ToggleCheck({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ accentColor: 'var(--accent)', width: 15, height: 15 }}
      />
      <span>{label}</span>
    </label>
  );
}
