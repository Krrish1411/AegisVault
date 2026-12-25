import * as React from 'react';
import {
  Shield,
  Plus,
  Maximize2,
  Upload,
  KeyRound,
  Landmark,
  CreditCard,
  ShieldCheck,
  Zap,
  Star,
} from 'lucide-react';
import {
  getHostname,
  getMonogram,
  type ExtensionLoginSummary,
  type HealthSummaryResponse,
  type StatusResponse,
  type UniversalItemSummary,
  type VaultCategory,
} from './types';

interface ExtensionDashboardProps {
  status: StatusResponse;
  health: HealthSummaryResponse | null;
  siteMatches: ExtensionLoginSummary[];
  recentItems: UniversalItemSummary[];
  tabOrigin: string;
  isPopup?: boolean;
  onNavigate: (cat: VaultCategory) => void;
  onAddNew: () => void;
  onOpenFullTab?: () => void;
  onFillTab: (id: string) => void;
  onSelectItem: (id: string) => void;
}

export function ExtensionDashboard({
  status,
  health,
  siteMatches,
  recentItems,
  tabOrigin,
  isPopup = false,
  onNavigate,
  onAddNew,
  onOpenFullTab,
  onFillTab,
  onSelectItem,
}: ExtensionDashboardProps) {
  const counts = status.counts ?? {
    all: status.itemCount,
    favorites: 0,
    passwords: status.itemCount,
    banking: 0,
    cards: status.cardsCount ?? 0,
    identity: 0,
    notes: status.notesCount ?? 0,
    developer: 0,
  };
  const score = health?.score ?? 100;
  const scoreColor =
    score >= 80 ? 'var(--success)' : score >= 55 ? 'var(--warning)' : 'var(--danger)';

  return (
    <div className="panel-enter" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 820 }}>
      {/* Hero Banner */}
      <div
        className="hero-weave hero-sheen"
        style={{
          borderRadius: 16,
          padding: isPopup ? '14px 16px' : '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 14px 32px rgba(0,0,0,0.28)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: isPopup ? 36 : 42,
                height: isPopup ? 36 : 42,
                borderRadius: 11,
                background: 'rgba(255,255,255,0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Shield size={isPopup ? 18 : 21} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: isPopup ? 15 : 18, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {status.vaultName}
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.88, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: 999, background: '#4ade80' }} />
                Private &amp; Offline · {counts.all} records encrypted locally
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, position: 'relative', zIndex: 1 }}>
          <button
            type="button"
            className="ext-btn tactile-btn"
            style={{ background: 'rgba(255,255,255,0.18)', borderColor: 'rgba(255,255,255,0.24)', color: '#fff', minHeight: 30, padding: '5px 11px', fontSize: 11.5 }}
            onClick={onAddNew}
          >
            <Plus size={13} /> Add Item
          </button>
          {isPopup && onOpenFullTab && (
            <button
              type="button"
              className="ext-btn tactile-btn"
              style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.2)', color: '#fff', minHeight: 30, padding: '5px 11px', fontSize: 11.5 }}
              onClick={onOpenFullTab}
            >
              <Maximize2 size={12} /> Full Tab
            </button>
          )}
          <button
            type="button"
            className="ext-btn tactile-btn"
            style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.2)', color: '#fff', minHeight: 30, padding: '5px 11px', fontSize: 11.5 }}
            onClick={() => onNavigate('import')}
          >
            <Upload size={12} /> Import
          </button>
        </div>
      </div>

      {/* Staggered KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPopup ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
          gap: 10,
        }}
      >
        <KpiCard
          index={0}
          label="Passwords"
          value={String(counts.passwords)}
          icon={KeyRound}
          color="var(--accent-hover)"
          onClick={() => onNavigate('passwords')}
        />
        <KpiCard
          index={1}
          label="Banks & UPI"
          value={String(counts.banking)}
          icon={Landmark}
          color="var(--success)"
          onClick={() => onNavigate('banking')}
        />
        <KpiCard
          index={2}
          label="Cards"
          value={String(counts.cards)}
          icon={CreditCard}
          color="var(--warning)"
          onClick={() => onNavigate('cards')}
        />
        <KpiCard
          index={3}
          label="Health"
          value={`${score}/100`}
          icon={ShieldCheck}
          color={scoreColor}
          onClick={() => onNavigate('health')}
        />
      </div>

      {/* This Site Quick-Fill */}
      {siteMatches.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="ext-section-hdr">
            <span>This Site ({getHostname(tabOrigin)})</span>
            <span>{siteMatches.length}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isPopup ? '1fr' : 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
            {siteMatches.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className="ext-item-row lift-card"
                onClick={() => onSelectItem(m.id)}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.username || 'No username'}
                  </div>
                </div>
                <button
                  type="button"
                  className="ext-btn ext-btn-primary tactile-btn"
                  style={{ minHeight: 28, padding: '4px 10px', fontSize: 11.5 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFillTab(m.id);
                  }}
                >
                  <Zap size={12} /> Fill
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pinned & Recently Used */}
      {recentItems.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="ext-section-hdr">
            <span>Pinned &amp; Recently Used</span>
            <span>{recentItems.length}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isPopup ? '1fr' : 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
            {recentItems.slice(0, isPopup ? 5 : 8).map((item) => {
              const tone = getMonogram(item.title);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="ext-item-row lift-card"
                  style={{ textAlign: 'left', width: '100%' }}
                  onClick={() => onSelectItem(item.id)}
                >
                  <div
                    className="ext-monogram"
                    style={{ background: tone.bg, color: tone.fg, borderColor: 'transparent', width: 32, height: 32 }}
                  >
                    {tone.initials}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontWeight: 600, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </span>
                      {item.favorite && <Star size={10} fill="var(--warning)" color="var(--warning)" />}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  index,
  label,
  value,
  icon: Icon,
  color,
  onClick,
}: {
  index: number;
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="vault-panel lift-card stagger-item tactile-btn"
      style={{
        ['--stagger-i' as string]: index,
        padding: '12px 13px',
        textAlign: 'left',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
      onClick={onClick}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)' }}>{label}</span>
        <Icon size={15} color={color} />
      </div>
      <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>
        {value}
      </div>
    </button>
  );
}
