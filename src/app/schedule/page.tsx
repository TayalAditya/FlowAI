'use client';

import { useEffect, useState, useRef, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import AgentBadge from '@/components/AgentBadge';
import { listenTasks, listenTodaySchedule, logAgentAction, createScheduleSlot, deleteScheduleSlot, clearScheduleForDate } from '@/lib/firestore';
import { scheduleTasks } from '@/lib/agents/scheduler';
import { monitorProgress } from '@/lib/agents/monitor';
import { parseICS, downloadICS } from '@/lib/ics';
import { Task, ScheduleSlot } from '@/lib/types';
import { Zap, Activity, ChevronLeft, ChevronRight, Upload, Download, CheckCircle, Battery, Trash2, X } from 'lucide-react';
import { todayIST, ENERGY_PROFILES } from '@/lib/utils';

const T = {
  base: '#F5FFF7',
  surface: '#FFFFF9',
  black: '#0c0c0a',
  green: '#00C566',
  greenSoft: '#EDFBF1',
  muted: '#6B6B5E',
  text: '#0c0c0a',
};

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8);

function timeToMinutes(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function hourLabel(h: number) {
  if (h === 12) return '12 PM';
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

export default function SchedulePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [dateOffset, setDateOffset] = useState(0);
  const [scheduling, setScheduling] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [monitorInsight, setMonitorInsight] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ count: number; label: string } | null>(null);
  const [energyProfileId, setEnergyProfileId] = useState<string>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('flowai_energy') ?? 'balanced';
    return 'balanced';
  });
  const [showEnergyPicker, setShowEnergyPicker] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const baseDate = new Date(todayIST() + 'T00:00:00');
  baseDate.setDate(baseDate.getDate() + dateOffset);
  const dateStr = baseDate.toLocaleDateString('en-CA');
  const dateLabel = baseDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    const u1 = listenTasks(user.uid, setTasks);
    const u2 = listenTodaySchedule(user.uid, dateStr, setSlots);
    return () => { u1(); u2(); };
  }, [user, dateStr]);

  const setEnergy = (id: string) => {
    setEnergyProfileId(id);
    localStorage.setItem('flowai_energy', id);
    setShowEnergyPicker(false);
  };

  const runScheduler = async () => {
    if (!user) return;
    const pending = tasks.filter((t) => t.status !== 'completed');
    if (!pending.length) return;
    setScheduling(true);
    setAiError(null);
    try {
      const profile = ENERGY_PROFILES.find((p) => p.id === energyProfileId);
      const data = await scheduleTasks(
        pending.map((t) => ({ id: t.id, title: t.title, priority: t.priority, estimatedMinutes: t.estimatedMinutes, deadline: t.deadline })),
        slots.map((s) => ({ date: s.date, startTime: s.startTime, endTime: s.endTime })),
        undefined,
        profile?.prompt,
      );
      for (const slot of data.slots ?? []) {
        await createScheduleSlot(user.uid, { ...slot, aiScheduled: true });
      }
      await logAgentAction(user.uid, {
        agent: 'scheduler',
        action: `Scheduled ${data.slots?.length ?? 0} tasks for ${dateStr}`,
        detail: data.summary ?? '',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setScheduling(false);
    }
  };

  const runMonitor = async () => {
    if (!user) return;
    setMonitoring(true);
    setAiError(null);
    try {
      const data = await monitorProgress(
        tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, deadline: t.deadline, scheduledAt: t.scheduledAt, priority: t.priority })),
      );
      setMonitorInsight(data.insights ?? '');
      await logAgentAction(user.uid, {
        agent: 'monitor',
        action: `Monitored: ${data.overdueTaskIds?.length ?? 0} overdue, ${data.atRiskTaskIds?.length ?? 0} at risk`,
        detail: data.insights ?? '',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setMonitoring(false);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!user) return;
    await deleteScheduleSlot(user.uid, slotId);
  };

  const handleExportICS = () => {
    if (!slots.length) return;
    downloadICS(
      slots.map((s) => ({ taskTitle: s.taskTitle, date: s.date, startTime: s.startTime, endTime: s.endTime })),
      `flowai-${dateStr}.ics`,
    );
    if (user) {
      logAgentAction(user.uid, {
        agent: 'scheduler',
        action: `Exported ${slots.length} blocks for ${dateStr}`,
        detail: 'Downloaded day as .ics — importable into Google / Apple / Outlook calendar.',
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleClearDay = async () => {
    if (!user || !slots.length) return;
    const n = await clearScheduleForDate(user.uid, dateStr);
    await logAgentAction(user.uid, {
      agent: 'scheduler',
      action: `Cleared ${n} slots for ${dateStr}`,
      detail: 'Removed all scheduled blocks for the day.',
      timestamp: new Date().toISOString(),
    });
  };

  const handleICSImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const events = parseICS(text);
      let saved = 0;
      for (const ev of events) {
        if (ev.allDay) continue; // skip all-day blocks
        await createScheduleSlot(user.uid, {
          taskId: '',
          date: ev.date,
          startTime: ev.startTime,
          endTime: ev.endTime,
          taskTitle: ev.title,
          aiScheduled: false,
        });
        saved++;
      }
      setImportResult({ count: saved, label: file.name });
      await logAgentAction(user.uid, {
        agent: 'scheduler',
        action: `Imported ${saved} events from ${file.name}`,
        detail: `${events.length} events parsed, ${saved} timed blocks saved as calendar slots`,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setImporting(false);
      // reset so same file can be re-imported
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const currentHour = parseInt(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }), 10);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: T.base }}>
        <div className="w-8 h-8 animate-spin" style={{ border: `2px solid ${T.black}`, borderTopColor: 'transparent', background: T.green, borderRadius: 2 }} />
      </div>
    );
  }

  return (
    <div style={{ background: T.base, minHeight: '100vh' }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6 lg:py-8">
        {/* Header */}
        <section className="nb-card zigzag-bottom" style={{ background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 p-4 sm:p-5">
            <div>
              <div className="nb-stamp mb-3">Schedule</div>
              <h1 style={{ margin: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 'clamp(2rem, 5vw, 3.2rem)', lineHeight: 0.95, letterSpacing: '-0.05em' }}>Time as a board</h1>
              <p style={{ marginTop: 10, color: T.muted, fontSize: 14, lineHeight: 1.6 }}>Run the monitor, or let the scheduler fill the open gaps with tasks.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* ICS Import */}
              <input
                ref={fileRef}
                type="file"
                accept=".ics,text/calendar"
                style={{ display: 'none' }}
                onChange={handleICSImport}
              />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={importing}
                className="nb-btn-ghost"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 12px', minHeight: 42 }}
                title="Import .ics calendar file"
              >
                <Upload size={14} className={importing ? 'animate-pulse' : ''} />
                <span className="hidden sm:block">{importing ? 'Importing...' : 'Import .ics'}</span>
              </button>

              <button
                onClick={handleExportICS}
                disabled={!slots.length}
                className="nb-btn-ghost"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 12px', minHeight: 42, opacity: slots.length ? 1 : 0.45 }}
                title="Export this day to your calendar (.ics)"
              >
                <Download size={14} />
                <span className="hidden sm:block">Export .ics</span>
              </button>

              <button
                onClick={() => setShowEnergyPicker((v) => !v)}
                className="nb-btn-ghost"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 12px', minHeight: 42 }}
                title="Set your energy profile for smarter scheduling"
              >
                <Battery size={14} />
                <span className="hidden sm:block">{ENERGY_PROFILES.find((p) => p.id === energyProfileId)?.emoji ?? '⚖️'}</span>
              </button>
              <button onClick={runMonitor} disabled={monitoring} className="nb-btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 12px', minHeight: 42 }}>
                <Activity size={14} className={monitoring ? 'animate-pulse' : ''} />
                <span className="hidden sm:block">Monitor</span>
              </button>
              <button onClick={runScheduler} disabled={scheduling} className="nb-btn-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 12px', minHeight: 42 }}>
                <Zap size={14} className={scheduling ? 'animate-pulse' : ''} />
                <span>{scheduling ? 'Scheduling...' : 'AI Schedule'}</span>
              </button>
            </div>
          </div>
        </section>

        {aiError && (
          <div className="nb-card" style={{ background: '#fff0f3', borderLeft: '6px solid #e11d48', padding: '12px 14px', marginTop: 16, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <span style={{ flexShrink: 0, marginTop: 2 }}>⚠️</span>
            <p style={{ margin: 0, flex: 1, color: '#0c0c0a', fontSize: 13, lineHeight: 1.5 }}>{aiError}</p>
            <button onClick={() => setAiError(null)} style={{ color: '#6B6B5E', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', flexShrink: 0 }}>
              <X size={15} />
            </button>
          </div>
        )}

        {/* Energy profile picker */}
        {showEnergyPicker && (
          <section className="nb-card fade-up" style={{ marginTop: 12, background: T.surface }}>
            <div style={{ padding: '12px 16px', borderBottom: `2px solid ${T.black}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Battery size={14} color={T.green} />
                <span style={{ fontFamily: 'var(--font-brutal)', fontSize: 14, fontWeight: 800, color: T.text }}>Energy Profile</span>
                <span style={{ marginLeft: 4, fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)' }}>AI schedules hard tasks at your peak hours</span>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10, padding: 12 }}>
              {ENERGY_PROFILES.map((p) => {
                const active = p.id === energyProfileId;
                return (
                  <button
                    key={p.id}
                    onClick={() => setEnergy(p.id)}
                    style={{
                      textAlign: 'left', cursor: 'pointer', padding: '10px 12px',
                      border: `2px solid ${active ? T.green : T.black}`,
                      boxShadow: active ? `3px 3px 0 ${T.green}` : `3px 3px 0 ${T.black}`,
                      background: active ? T.greenSoft : T.surface,
                      borderRadius: 2, transition: 'all 0.1s',
                    }}
                  >
                    <div style={{ fontSize: 20, marginBottom: 4 }}>{p.emoji}</div>
                    <div style={{ fontFamily: 'var(--font-brutal)', fontSize: 13, fontWeight: 800, color: T.text }}>{p.label}</div>
                    <div style={{ fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)', marginTop: 2, lineHeight: 1.4 }}>{p.description}</div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Import success banner */}
        {importResult && (
          <section className="nb-card nb-lift fade-up" style={{ marginTop: 16, background: T.greenSoft, borderLeft: `6px solid ${T.green}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16 }}>
              <CheckCircle size={18} color={T.green} strokeWidth={2.5} />
              <div>
                <p style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontWeight: 800, fontSize: 14, color: T.text }}>
                  {importResult.count} events imported
                </p>
                <p style={{ margin: 0, fontSize: 12, color: T.muted, fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                  from {importResult.label} — they appear as blocked slots. Now run AI Schedule to fill the gaps.
                </p>
              </div>
              <button
                onClick={() => setImportResult(null)}
                style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: T.muted, fontSize: 18, lineHeight: 1 }}
              >×</button>
            </div>
          </section>
        )}

        {/* Monitor insight */}
        {monitorInsight && (
          <section className="nb-card nb-lift" style={{ marginTop: 16, background: T.greenSoft, borderLeft: `6px solid ${T.green}` }}>
            <div style={{ padding: 16 }}>
              <div className="mb-2"><AgentBadge agent="monitor" active /></div>
              <p style={{ margin: 0, color: T.text, fontSize: 14, lineHeight: 1.6 }}>{monitorInsight}</p>
            </div>
          </section>
        )}

        {/* Date navigator + timeline */}
        <section className="nb-card" style={{ marginTop: 16, background: T.surface, overflow: 'hidden' }}>
          <div className="flex items-center gap-2 p-1 sm:p-2 border-b-2" style={{ borderColor: T.black }}>
            <button onClick={() => setDateOffset((d) => d - 1)} className="nb-btn-ghost" style={{ width: 40, height: 40, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <ChevronLeft size={16} />
            </button>
            <span style={{ flex: 1, textAlign: 'center', fontFamily: 'var(--font-brutal)', fontSize: 16, fontWeight: 800, color: T.text }}>{dateLabel}</span>
            {slots.length > 0 && (
              <button onClick={handleClearDay} title="Clear all blocks for this day" className="nb-btn-ghost" style={{ height: 40, padding: '0 10px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                <X size={14} />
                <span className="hidden sm:block">Clear day</span>
              </button>
            )}
            <button onClick={() => setDateOffset((d) => d + 1)} className="nb-btn-ghost" style={{ width: 40, height: 40, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[340px]">
              {HOURS.map((hour) => {
                const hourSlots = slots.filter((s) => {
                  const start = timeToMinutes(s.startTime);
                  return start >= hour * 60 && start < (hour + 1) * 60;
                });
                const isNow = currentHour === hour && dateOffset === 0;

                return (
                  <div key={hour} className="flex border-b-2 last:border-0" style={{ borderColor: T.black, minHeight: hourSlots.length > 0 ? 'auto' : '46px', background: isNow ? T.greenSoft : T.surface }}>
                    <div className="w-16 sm:w-20 shrink-0 px-2 sm:px-3 pt-3 text-[10px] sm:text-xs font-mono border-r-2" style={{ color: isNow ? T.green : T.muted, borderColor: T.black }}>
                      {hourLabel(hour)}
                    </div>
                    <div className="flex-1 p-2 sm:p-3 space-y-2">
                      {isNow && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: T.green }} />
                          <div className="flex-1 h-px" style={{ background: T.green }} />
                          <span className="text-[10px] font-mono" style={{ color: T.green }}>now</span>
                        </div>
                      )}
                      {hourSlots.map((slot, index) => (
                        <div key={slot.id} className="nb-card-sm fade-up group" style={{ padding: 10, background: slot.aiScheduled ? T.greenSoft : T.surface, animationDelay: `${index * 50}ms` }}>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ flex: 1, minWidth: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 14, lineHeight: 1.3, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{slot.taskTitle}</span>
                            <span className="nb-tag" style={{ flexShrink: 0 }}>{slot.startTime}–{slot.endTime}</span>
                            <button
                              onClick={() => handleDeleteSlot(slot.id)}
                              title="Remove this block"
                              style={{ flexShrink: 0, padding: 4, border: 'none', background: 'transparent', cursor: 'pointer', color: T.muted, display: 'flex', borderRadius: 2, transition: 'color 0.12s' }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = '#e11d48'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = T.muted; }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          {slot.aiScheduled
                            ? <div className="mt-1"><span className="nb-stamp">AI</span></div>
                            : <div className="mt-1"><span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: T.muted }}>imported</span></div>
                          }
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ICS import help tip */}
        <p style={{ marginTop: 16, fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)', textAlign: 'center', lineHeight: 1.6 }}>
          TIP: Export your Google / Apple / Outlook calendar as a .ics file and import it here. The AI scheduler will avoid those blocks.
        </p>
      </div>
    </div>
  );
}
