'use client';

import { MorningBrief as MorningBriefType } from '@/lib/types';
import { Sun, AlertTriangle, Lightbulb, Sparkles } from 'lucide-react';
import AgentBadge from './AgentBadge';

interface MorningBriefProps {
  brief: MorningBriefType | null;
  loading?: boolean;
}

export default function MorningBrief({ brief, loading }: MorningBriefProps) {
  if (loading) {
    return (
      <div className="nb-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <AgentBadge agent="planner" active />
          <span style={{ color: '#6B6B5E', fontSize: 12, fontFamily: 'var(--font-mono)' }} className="animate-pulse">Generating your brief...</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="shimmer" style={{ height: 16, border: '1.5px solid #0c0c0a' }} />
          <div className="shimmer" style={{ height: 16, width: '75%', border: '1.5px solid #0c0c0a' }} />
          <div className="shimmer" style={{ height: 16, width: '50%', border: '1.5px solid #0c0c0a' }} />
        </div>
      </div>
    );
  }

  if (!brief) return null;

  return (
    <div className="nb-card fade-up" style={{ padding: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 30, height: 30, background: '#00C566', border: '2px solid #0c0c0a',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '2px 2px 0 #0c0c0a',
          }}>
            <Sun size={15} color="#0c0c0a" strokeWidth={2.5} />
          </div>
          <AgentBadge agent="planner" />
        </div>
        {brief.urgentCount > 0 && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 11, color: '#0c0c0a', fontFamily: 'var(--font-mono)', fontWeight: 700,
            background: '#fbbf24', padding: '3px 9px', border: '1.5px solid #0c0c0a',
          }}>
            <AlertTriangle size={11} />
            {brief.urgentCount} urgent
          </span>
        )}
      </div>

      {/* Greeting */}
      <p style={{
        color: '#0c0c0a', fontWeight: 600, fontSize: 14, lineHeight: 1.6, marginBottom: 16,
        borderLeft: '4px solid #00C566', paddingLeft: 12,
      }}>
        {brief.greeting}
      </p>

      {/* Focus tasks */}
      {brief.focusTasks.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ color: '#6B6B5E', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.12em', fontFamily: 'var(--font-mono)', fontWeight: 700, marginBottom: 8 }}>Focus today</p>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, listStyle: 'none', padding: 0, margin: 0 }}>
            {brief.focusTasks.filter(Boolean).map((t, i) => (
              <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#3d4a3e' }}>
                <span style={{
                  width: 18, height: 18, background: '#00C566', border: '1.5px solid #0c0c0a',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, color: '#0c0c0a', fontFamily: 'var(--font-mono)', fontWeight: 800, flexShrink: 0,
                }}>
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Suggestion */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 8, padding: 12,
        background: '#EDFBF1', border: '2px solid #0c0c0a', marginBottom: 12,
      }}>
        <Lightbulb size={14} color="#009950" style={{ marginTop: 2, flexShrink: 0 }} />
        <p style={{ fontSize: 12, color: '#0c0c0a', lineHeight: 1.5, margin: 0 }}>{brief.suggestion}</p>
      </div>

      {/* Motivation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Sparkles size={12} color="#00C566" />
        <p style={{ fontSize: 12, color: '#6B6B5E', fontStyle: 'italic', margin: 0 }}>{brief.motivationalNote}</p>
      </div>
    </div>
  );
}
