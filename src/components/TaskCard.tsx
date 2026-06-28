'use client';

import { Task } from '@/lib/types';
import { priorityConfig, statusConfig, getRelativeTime, formatDuration } from '@/lib/utils';
import { Check, Clock, Trash2, Zap } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
  onRemind?: (task: Task) => void;
}

const PRIORITY_COLOR: Record<string, string> = {
  urgent: '#e11d48',
  high:   '#d97706',
  medium: '#0891b2',
  low:    '#6B6B5E',
};

export default function TaskCard({ task, onComplete, onDelete, onRemind }: TaskCardProps) {
  const pCfg = priorityConfig[task.priority];
  const sCfg = statusConfig[task.status];
  const isUrgent = task.priority === 'urgent';
  const isDone = task.status === 'completed';
  const pColor = PRIORITY_COLOR[task.priority] ?? '#6B6B5E';

  return (
    <div
      className="nb-card-sm nb-lift group"
      style={{
        position: 'relative',
        borderLeft: `6px solid ${isDone ? '#9aab9c' : pColor}`,
        opacity: isDone ? 0.55 : 1,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 14 }}>
        {/* Completion toggle */}
        <button
          onClick={() => !isDone && onComplete(task.id)}
          style={{
            marginTop: 2, flexShrink: 0, width: 20, height: 20,
            border: '2px solid #0c0c0a',
            background: isDone ? '#00C566' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: isDone ? 'default' : 'pointer', borderRadius: 2,
            transition: 'background 0.12s',
          }}
          title={isDone ? 'Completed' : 'Mark complete'}
        >
          {isDone && <Check size={12} color="#0c0c0a" strokeWidth={3.5} />}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            fontFamily: 'var(--font-brutal)', fontWeight: 700, fontSize: 14, lineHeight: 1.3,
            color: isDone ? '#6B6B5E' : '#0c0c0a',
            textDecoration: isDone ? 'line-through' : 'none',
            margin: 0,
          }}>
            {task.title}
          </p>
          {task.description && (
            <p style={{
              color: '#6B6B5E', fontSize: 12, marginTop: 4, lineHeight: 1.5,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>
              {task.description}
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, letterSpacing: '0.05em',
              color: '#0c0c0a', background: pColor, padding: '2px 7px',
              border: '1.5px solid #0c0c0a', textTransform: 'uppercase',
            }}>
              {pCfg.label}
            </span>

            {task.estimatedMinutes && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, color: '#6B6B5E', fontFamily: 'var(--font-mono)' }}>
                <Clock size={9} />
                {formatDuration(task.estimatedMinutes)}
              </span>
            )}

            {task.deadline && (
              <span style={{
                fontSize: 10, fontFamily: 'var(--font-mono)',
                color: task.status === 'overdue' ? '#e11d48' : '#6B6B5E',
                fontWeight: task.status === 'overdue' ? 700 : 400,
              }}>
                {getRelativeTime(task.deadline)}
              </span>
            )}

            {task.aiGenerated && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10, color: '#009950', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                <Zap size={8} />
                AI
              </span>
            )}

            <span style={{
              fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 700,
              padding: '2px 7px', border: '1.5px solid #0c0c0a',
              color: '#0c0c0a', background: '#EDFBF1',
            }}>
              {sCfg.label}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1" style={{ flexShrink: 0 }}>
          {onRemind && !isDone && (
            <button
              onClick={() => onRemind(task)}
              style={{ padding: 6, border: '2px solid transparent', background: 'transparent', cursor: 'pointer', color: '#6B6B5E', display: 'flex', borderRadius: 2, transition: 'all 0.12s' }}
              onMouseEnter={e => { const el = e.currentTarget; el.style.color = '#009950'; el.style.border = '2px solid #0c0c0a'; el.style.background = '#EDFBF1'; }}
              onMouseLeave={e => { const el = e.currentTarget; el.style.color = '#6B6B5E'; el.style.border = '2px solid transparent'; el.style.background = 'transparent'; }}
              title="Get AI reminder"
            >
              <Zap size={13} />
            </button>
          )}
          <button
            onClick={() => onDelete(task.id)}
            style={{ padding: 6, border: '2px solid transparent', background: 'transparent', cursor: 'pointer', color: '#6B6B5E', display: 'flex', borderRadius: 2, transition: 'all 0.12s' }}
            onMouseEnter={e => { const el = e.currentTarget; el.style.color = '#e11d48'; el.style.border = '2px solid #0c0c0a'; el.style.background = '#fff0f3'; }}
            onMouseLeave={e => { const el = e.currentTarget; el.style.color = '#6B6B5E'; el.style.border = '2px solid transparent'; el.style.background = 'transparent'; }}
            title="Delete"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
