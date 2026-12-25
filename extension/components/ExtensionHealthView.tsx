import * as React from 'react';
import { ShieldCheck, AlertTriangle, Repeat, Clock, KeyRound, ChevronRight } from 'lucide-react';
import type { HealthSummaryResponse } from './types';

interface ExtensionHealthViewProps {
  health: HealthSummaryResponse | null;
  onSelectFix: (id: string) => void;
  onRefresh: () => void;
}

export function ExtensionHealthView({ health, onSelectFix, onRefresh }: ExtensionHealthViewProps) {
  if (!health) {
    return <div style={{ padding: 20, color: 'var(--muted)' }}>Scanning vault locally…</div>;
  }

  const score = health.score;
  const color = score >= 80 ? 'var(--success)' : score >= 55 ? 'var(--warning)' : 'var(--danger)';
  const reusedIds = Array.from(new Set(health.reusedGroups.flatMap((g) => g.itemIds)));

  return (
    <div className="panel-enter" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
      {/* Score Card */}
      <div className="vault-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={24} color={color} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Security Health Score</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                100% offline audit across {health.totalLogins} login(s)
              </div>
            </div>
          </div>
          <div className="tabular-nums" style={{ fontSize: 28, fontWeight: 800, color }}>
            {score}
          </div>
        </div>
        <div style={{ height: 7, borderRadius: 999, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
          <div
            className="strength-bar-fill"
            style={{ background: color, transform: `scaleX(${Math.max(0.04, score / 100)})` }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--muted)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <KeyRound size={12} /> {health.missingTotpCount} login(s) without 2FA
          </span>
          <button type="button" className="ext-btn ext-btn-ghost" style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }} onClick={onRefresh}>
            Re-scan
          </button>
        </div>
      </div>

      {/* Audit Buckets */}
      <AuditSection
        title="Weak Passwords"
        subtitle="Shorter than 12 chars or missing character variety"
        icon={AlertTriangle}
        color="var(--danger)"
        ids={health.weakIds}
        health={health}
        onSelect={onSelectFix}
      />
      <AuditSection
        title="Reused Passwords"
        subtitle="Identical passwords detected (compared by hash only)"
        icon={Repeat}
        color="var(--warning)"
        ids={reusedIds}
        health={health}
        onSelect={onSelectFix}
      />
      <AuditSection
        title="Old Passwords (>180 days)"
        subtitle="Consider rotating long-lived passwords"
        icon={Clock}
        color="var(--accent-hover)"
        ids={health.oldPasswordIds}
        health={health}
        onSelect={onSelectFix}
      />
    </div>
  );
}

function AuditSection({
  title,
  subtitle,
  icon: Icon,
  color,
  ids,
  health,
  onSelect,
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  color: string;
  ids: string[];
  health: HealthSummaryResponse;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="vault-panel" style={{ padding: 13, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon size={16} color={color} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 12.5 }}>{title}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>{subtitle}</div>
          </div>
        </div>
        <span
          className="tabular-nums"
          style={{
            fontSize: 11.5,
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 999,
            background: ids.length === 0 ? 'var(--success-soft)' : 'var(--surface-elevated)',
            color: ids.length === 0 ? 'var(--success)' : color,
          }}
        >
          {ids.length}
        </span>
      </div>

      {ids.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
          {ids.slice(0, 12).map((id) => {
            const meta = health.itemsById[id];
            if (!meta) return null;
            return (
              <button
                key={id}
                type="button"
                className="ext-item-row lift-card"
                style={{ width: '100%', textAlign: 'left', padding: '7px 10px' }}
                onClick={() => onSelect(id)}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {meta.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {meta.subtitle}
                  </div>
                </div>
                <ChevronRight size={14} color="var(--muted)" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
