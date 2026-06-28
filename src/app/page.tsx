'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { ArrowRight, Zap, Calendar, Activity, Bell, Sun } from 'lucide-react';
import Logo from '@/components/Logo';

/* ── Design tokens ─────────────────────────────────────────
   Neo-brutalist: warm white + jet black + punchy amber.
   NO violet, NO gradients, NO dark background.
   Every color decision is deliberate and non-AI-default.
──────────────────────────────────────────────────────────── */
const T = {
  bg:      '#F5FFF7',   // faint green-tinted white — matches app shell
  black:   '#0c0c0a',   // near-black, warmer than pure #000
  amber:   '#00C566',   // PRIMARY accent: punchy green (was amber)
  red:     '#e11d48',   // hot red — overdue items, urgency
  muted:   '#6B6B5E',   // warm grey for secondary text
  border:  '#0c0c0a',   // borders are black — hard edge, no softening
  cardBg:  '#FFFFF9',   // slightly warm white for cards
};

const SHADOW = '4px 4px 0px #0c0c0a';      // brutalist shadow — offset, not blur
const SHADOW_LG = '6px 6px 0px #0c0c0a';

const AGENTS = [
  { icon: Zap,      label: 'Decomposer', tag: 'GOAL → TASKS',     color: '#7c3aed', status: 'Breaking "Crack FAANG" → 6 concrete subtasks' },
  { icon: Calendar, label: 'Scheduler',  tag: 'TASKS → CALENDAR', color: '#0891b2', status: 'Blocked 9–11 AM for deep work. Buffer added.' },
  { icon: Activity, label: 'Monitor',    tag: 'WATCH DEADLINES',  color: '#d97706', status: 'Resume draft: 2h overdue. Escalating now.' },
  { icon: Bell,     label: 'Reminder',   tag: 'SMART NUDGES',     color: '#db2777', status: 'Mock interview in 45 min — nudge queued.' },
  { icon: Sun,      label: 'Planner',    tag: 'DAILY BRIEF',      color: '#059669', status: 'Brief ready: 3 urgent, 9 pending today.' },
];

function AgentRow({ agent, active, idx }: { agent: typeof AGENTS[0]; active: number; idx: number }) {
  const on = active === idx;
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 0,
      borderBottom: idx < AGENTS.length - 1 ? `2px solid ${T.black}` : 'none',
      background: on ? T.amber : T.cardBg,
      transition: 'background 0.3s ease',
    }}>
      {/* Index */}
      <div style={{
        width: 44, flexShrink: 0, alignSelf: 'stretch',
        borderRight: `2px solid ${T.black}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: on ? '#0c0c0a' : 'transparent',
        transition: 'background 0.3s ease',
      }}>
        <span style={{
          fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
          color: on ? T.amber : T.muted,
          transition: 'color 0.3s',
        }}>{String(idx + 1).padStart(2, '0')}</span>
      </div>

      {/* Label */}
      <div style={{ width: 130, flexShrink: 0, padding: '14px 14px', borderRight: `2px solid ${T.black}` }}>
        <div style={{
          fontFamily: 'var(--font-brutal)', fontSize: 13, fontWeight: 700,
          color: on ? T.black : T.black, letterSpacing: '-0.01em',
        }}>{agent.label}</div>
        <div style={{
          fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
          color: on ? '#3a3a2e' : T.muted, letterSpacing: '0.08em', marginTop: 2,
        }}>{agent.tag}</div>
      </div>

      {/* Status */}
      <div style={{ flex: 1, padding: '14px 16px', minWidth: 0 }}>
        <span style={{
          fontFamily: 'var(--font-mono)', fontSize: 12,
          color: on ? T.black : '#b0af9e',
          transition: 'color 0.3s',
          overflow: 'hidden', display: 'block', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        }}>
          {on && <span style={{ marginRight: 6 }}>▸</span>}
          {agent.status}
        </span>
      </div>
    </div>
  );
}

function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading, router]);

  useEffect(() => {
    const t = setInterval(() => setActive(i => (i + 1) % AGENTS.length), 2200);
    return () => clearInterval(t);
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.bg }}>
        <div style={{ width: 28, height: 28, border: `3px solid ${T.black}`, borderTopColor: T.amber }} className="animate-spin" />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: T.bg, color: T.black, fontFamily: 'var(--font-body)' }}>

      {/* ── NAV ─────────────────────────────────────── */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '18px 28px',
        borderBottom: `2px solid ${T.black}`,
        background: T.bg,
        position: 'sticky', top: 0, zIndex: 50,
      }}>
        {/* Logo */}
        <Logo href={null} size={34} fontSize={20} accent={T.amber} bg={T.black} textColor={T.black} />

        {/* Status */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '6px 14px',
          border: `2px solid ${T.black}`,
          background: '#0c0c0a',
          boxShadow: '3px 3px 0 #00C566',
        }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} className="animate-pulse" />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#22c55e', letterSpacing: '0.06em' }}>
            5 AGENTS RUNNING
          </span>
        </div>
      </nav>

      {/* ── HERO ────────────────────────────────────── */}
      <section style={{ padding: '64px 28px 0', maxWidth: 1100, margin: '0 auto' }}>

        {/* Tag */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          padding: '5px 12px', marginBottom: 28,
          border: `2px solid ${T.black}`,
          background: T.amber,
          fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 800,
          letterSpacing: '0.12em', color: T.black,
        }}>
          ✦ AGENTIC PRODUCTIVITY OS
        </div>

        {/* Headline — the thesis */}
        <h1 style={{
          fontFamily: 'var(--font-brutal)',
          fontWeight: 800,
          fontSize: 'clamp(3rem, 9vw, 6.5rem)',
          lineHeight: 1.0,
          letterSpacing: '-0.03em',
          margin: '0 0 24px',
          color: T.black,
          maxWidth: 820,
        }}>
          You keep missing deadlines.{' '}
          <span style={{
            display: 'inline-block',
            background: T.black,
            color: T.amber,
            padding: '0 8px',
          }}>
            Five agents
          </span>{' '}
          won't let that happen.
        </h1>

        {/* Sub */}
        <p style={{
          fontSize: '1.15rem', color: T.muted, maxWidth: 520,
          lineHeight: 1.65, margin: '0 0 48px', fontWeight: 400,
        }}>
          FlowAI breaks your goals, schedules your day, monitors progress, and sends context-aware reminders — all without you lifting a finger.
        </p>

        {/* ── Agent terminal ───────────────────────── */}
        <div style={{
          border: `2px solid ${T.black}`,
          boxShadow: SHADOW_LG,
          background: T.cardBg,
          marginBottom: 40,
          maxWidth: 700,
        }}>
          {/* Terminal header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 16px',
            borderBottom: `2px solid ${T.black}`,
            background: T.black,
          }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: T.amber, fontWeight: 700, letterSpacing: '0.08em' }}>
              AGENT RUNTIME
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {['#e11d48','#00C566','#22c55e'].map(c => (
                <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
              ))}
            </div>
          </div>
          {/* Rows */}
          {AGENTS.map((a, i) => (
            <AgentRow key={a.label} agent={a} active={active} idx={i} />
          ))}
        </div>

        {/* ── CTA ──────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', paddingBottom: 80 }}>
          <button
            onClick={signInWithGoogle}
            className="group active:translate-y-[2px] active:shadow-none"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 12,
              padding: '15px 28px',
              border: `2px solid ${T.black}`,
              background: T.black,
              color: T.amber,
              fontFamily: 'var(--font-brutal)', fontWeight: 800, fontSize: '1.05rem',
              letterSpacing: '-0.01em',
              boxShadow: SHADOW,
              cursor: 'pointer',
              transition: 'transform 0.12s ease, box-shadow 0.12s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translate(-2px,-2px)'; e.currentTarget.style.boxShadow = '6px 6px 0 ' + T.amber; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translate(0,0)'; e.currentTarget.style.boxShadow = SHADOW; }}
          >
            <svg viewBox="0 0 24 24" style={{ width: 20, height: 20, flexShrink: 0 }}>
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Sign in with Google
            <ArrowRight size={18} className="group-hover:translate-x-1" style={{ transition: 'transform 0.15s' }} />
          </button>

          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: T.muted, letterSpacing: '0.05em' }}>
            Free · No card required
          </span>
        </div>
      </section>

      {/* ── FEATURE STRIP ───────────────────────────── */}
      <section style={{ borderTop: `2px solid ${T.black}`, borderBottom: `2px solid ${T.black}`, background: T.black }}>
        <div style={{
          maxWidth: 1100, margin: '0 auto',
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
        }}>
          {[
            { label: 'Goals become tasks', sub: 'Decomposer agent breaks any goal into subtasks with time estimates.' },
            { label: 'Calendar fills itself', sub: 'Scheduler agent slots each task into your day around existing blocks.' },
            { label: 'Nothing slips through', sub: 'Monitor + Reminder agents keep you aware of what needs attention now.' },
          ].map((f, i) => (
            <div key={f.label} style={{
              padding: '32px 28px',
              borderRight: i < 2 ? `2px solid #2a2a2a` : 'none',
            }}>
              <div style={{ fontFamily: 'var(--font-brutal)', fontWeight: 800, fontSize: '1.1rem', color: T.amber, marginBottom: 10, letterSpacing: '-0.01em' }}>
                {f.label}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: '#8a8a7e', lineHeight: 1.6 }}>
                {f.sub}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FOOTER ──────────────────────────────────── */}
      <footer style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 28px', maxWidth: 1100, margin: '0 auto',
      }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: T.muted, letterSpacing: '0.04em' }}>
          VIBE2SHIP 2026 · BUILT ON GOOGLE CLOUD
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: T.muted }}>
          by Aditya Tayal
        </span>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <AuthProvider>
      <LoginPage />
    </AuthProvider>
  );
}
