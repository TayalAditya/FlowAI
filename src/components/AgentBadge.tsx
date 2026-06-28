'use client';

import { AgentType } from '@/lib/types';

const AGENT_META: Record<AgentType, { label: string; color: string }> = {
  decomposer: { label: 'DECOMPOSER', color: '#7c3aed' },
  scheduler:  { label: 'SCHEDULER',  color: '#0891b2' },
  monitor:    { label: 'MONITOR',    color: '#d97706' },
  reminder:   { label: 'REMINDER',   color: '#db2777' },
  planner:    { label: 'PLANNER',    color: '#059669' },
};

interface AgentBadgeProps {
  agent: AgentType;
  active?: boolean;
  size?: 'sm' | 'md';
}

export default function AgentBadge({ agent, active = false, size = 'sm' }: AgentBadgeProps) {
  const { label, color } = AGENT_META[agent];
  const pad = size === 'sm' ? '3px 8px' : '5px 12px';
  const fs  = size === 'sm' ? 10 : 12;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: size === 'sm' ? 5 : 7,
      fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.07em',
      fontSize: fs, color,
      background: `${color}12`,
      border: `1.5px solid ${active ? color : color + '50'}`,
      borderRadius: 2, padding: pad, whiteSpace: 'nowrap',
      transition: 'border-color 0.2s',
    }}>
      {active && (
        <span className="agent-pulse" style={{
          width: 6, height: 6, borderRadius: '50%',
          background: color, display: 'inline-block', flexShrink: 0,
        }} />
      )}
      {label}
    </span>
  );
}
