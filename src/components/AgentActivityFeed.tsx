'use client';

import { AgentLog } from '@/lib/types';
import AgentBadge from './AgentBadge';
import { cn } from '@/lib/utils';

interface AgentActivityFeedProps {
  logs: AgentLog[];
  className?: string;
}

function timeAgo(ts: string | null | undefined) {
  // serverTimestamp() is null locally until the write is confirmed by the server.
  // A freshly-written log fires the snapshot with timestamp === null → guard it.
  if (!ts) return 'just now';
  const t = new Date(ts).getTime();
  if (Number.isNaN(t)) return 'just now';
  const diff = Date.now() - t;
  if (diff < 0) return 'just now';
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function AgentActivityFeed({ logs, className }: AgentActivityFeedProps) {
  const recent = logs.slice(0, 8);

  return (
    <div className={cn('flex flex-col gap-0', className)}>
      {recent.length === 0 && (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: '#6B6B5E', fontSize: 13 }}>
          <div style={{ fontSize: 24, marginBottom: 8, opacity: 0.4 }}>✦</div>
          <span style={{ fontFamily: 'var(--font-mono)' }}>Agents will appear here as they work</span>
        </div>
      )}
      {recent.map((log, i) => (
        <div
          key={log.id}
          className="slide-in"
          style={{
            display: 'flex', alignItems: 'flex-start', gap: 10,
            padding: '10px 12px',
            borderBottom: i < recent.length - 1 ? '2px solid #0c0c0a' : 'none',
            animationDelay: `${i * 50}ms`,
            transition: 'background 0.12s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = '#EDFBF1'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
        >
          <div style={{ marginTop: 2, flexShrink: 0 }}>
            <AgentBadge agent={log.agent} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* timestamp on same row as action, right-aligned */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, justifyContent: 'space-between' }}>
              <p style={{
                color: '#0c0c0a', fontSize: 12, lineHeight: 1.3, fontWeight: 600, margin: 0,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0,
              }}>{log.action}</p>
              <span style={{ color: '#6B6B5E', fontSize: 10, flexShrink: 0, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                {timeAgo(log.timestamp)}
              </span>
            </div>
            <p style={{
              color: '#6B6B5E', fontSize: 11, marginTop: 2,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>{log.detail}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
