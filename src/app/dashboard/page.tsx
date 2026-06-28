'use client';

import { useEffect, useState, useCallback, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import MorningBrief from '@/components/MorningBrief';
import AgentActivityFeed from '@/components/AgentActivityFeed';
import { listenTasks, listenTodaySchedule, listenAgentLogs, logAgentAction, createScheduleSlot } from '@/lib/firestore';
import { generateMorningBrief } from '@/lib/agents/morning-planner';
import { scheduleTasks } from '@/lib/agents/scheduler';
import { Task, ScheduleSlot, AgentLog, MorningBrief as MorningBriefType } from '@/lib/types';
import { Calendar, RefreshCw, Zap, CheckSquare, AlertTriangle, Clock, X, Bell, BellOff } from 'lucide-react';
import { todayIST, todayLabelIST } from '@/lib/utils';
import { getPermission, requestPermission, checkDeadlines, type NotifyPermission } from '@/lib/notifications';

const T = {
  base: '#F5FFF7',
  surface: '#FFFFF9',
  black: '#0c0c0a',
  green: '#00C566',
  greenSoft: '#EDFBF1',
  muted: '#6B6B5E',
  text: '#0c0c0a',
};

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [todaySlots, setTodaySlots] = useState<ScheduleSlot[]>([]);
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [brief, setBrief] = useState<MorningBriefType | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [schedulingLoading, setSchedulingLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notifyPerm, setNotifyPerm] = useState<NotifyPermission>('default');

  const today = todayIST();

  useEffect(() => {
    setNotifyPerm(getPermission());
  }, []);

  const enableNotifications = async () => {
    const result = await requestPermission();
    setNotifyPerm(result);
    if (result === 'granted') {
      // immediate confirmation nudge + sweep current tasks
      checkDeadlines(tasks);
    }
  };

  // Deadline watcher — sweeps tasks now and every 10 min while the tab is open.
  // This is the Reminder agent's billing-free delivery channel.
  useEffect(() => {
    if (notifyPerm !== 'granted' || tasks.length === 0) return;
    checkDeadlines(tasks);
    const interval = setInterval(() => checkDeadlines(tasks), 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [notifyPerm, tasks]);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    const unsub1 = listenTasks(user.uid, setTasks);
    const unsub2 = listenTodaySchedule(user.uid, today, setTodaySlots);
    const unsub3 = listenAgentLogs(user.uid, setAgentLogs);
    return () => { unsub1(); unsub2(); unsub3(); };
  }, [user, today]);

  const fetchMorningBrief = useCallback(async () => {
    if (!user) return;
    setBriefLoading(true);
    setAiError(null);
    try {
      const data = await generateMorningBrief(
        user.displayName?.split(' ')[0] ?? 'there',
        tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, deadline: t.deadline })),
        todaySlots,
      );
      setBrief(data);
      await logAgentAction(user.uid, {
        agent: 'planner',
        action: 'Generated morning brief',
        detail: data.scheduleSummary ?? '',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setBriefLoading(false);
    }
  }, [user, tasks, todaySlots]);

  useEffect(() => {
    if (user && tasks.length > 0 && !brief && !briefLoading) {
      fetchMorningBrief();
    }
  }, [user, tasks.length, brief, briefLoading, fetchMorningBrief]);

  const runScheduler = async () => {
    if (!user) return;
    const pendingTasks = tasks.filter((t) => t.status !== 'completed' && !t.scheduledAt);
    if (pendingTasks.length === 0) return;
    setSchedulingLoading(true);
    setAiError(null);
    try {
      const data = await scheduleTasks(
        pendingTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority, estimatedMinutes: t.estimatedMinutes, deadline: t.deadline })),
        todaySlots.map((s) => ({ date: s.date, startTime: s.startTime, endTime: s.endTime })),
      );
      for (const slot of data.slots ?? []) {
        await createScheduleSlot(user.uid, { ...slot, aiScheduled: true });
      }
      await logAgentAction(user.uid, {
        agent: 'scheduler',
        action: `Scheduled ${data.slots?.length ?? 0} tasks`,
        detail: data.summary ?? '',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setSchedulingLoading(false);
    }
  };

  const pendingCount = tasks.filter((t) => t.status !== 'completed').length;
  const urgentCount = tasks.filter((t) => t.priority === 'urgent' && t.status !== 'completed').length;
  const completedToday = tasks.filter((t) => t.status === 'completed' && t.completedAt?.startsWith(today)).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: T.base }}>
        <div className="w-8 h-8 animate-spin" style={{ border: `2px solid ${T.black}`, borderTopColor: 'transparent', background: T.green, borderRadius: 2 }} />
      </div>
    );
  }

  return (
    <div style={{ background: T.base, minHeight: '100vh' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 lg:py-8">
        <section className="nb-card zigzag-bottom" style={{ background: T.surface, marginBottom: 16, ['--zz-color' as never]: T.surface } as CSSProperties}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 p-4 sm:p-5">
            <div>
              <div className="nb-stamp mb-3">Dashboard</div>
              <h1 style={{ margin: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 'clamp(1.6rem, 7vw, 3.4rem)', lineHeight: 0.98, letterSpacing: '-0.05em', overflowWrap: 'break-word' }}>
                {todayLabelIST()}
              </h1>
              <p style={{ marginTop: 10, color: T.muted, fontSize: 14, lineHeight: 1.6, maxWidth: 640 }}>
                Hey <span style={{ color: T.text, fontWeight: 700 }}>{user?.displayName?.split(' ')[0]}</span>, you have {pendingCount} pending tasks and {urgentCount} urgent items in motion today.
              </p>
            </div>
            <div className="flex items-center gap-2" style={{ alignSelf: 'flex-start' }}>
              {notifyPerm !== 'unsupported' && (
                <button
                  onClick={enableNotifications}
                  disabled={notifyPerm === 'granted' || notifyPerm === 'denied'}
                  className={notifyPerm === 'granted' ? 'nb-btn-ghost' : 'nb-btn-black'}
                  title={
                    notifyPerm === 'granted' ? 'Reminders on — agents will nudge you'
                    : notifyPerm === 'denied' ? 'Blocked in browser settings'
                    : 'Get notified before deadlines'
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 14px', minHeight: 44 }}
                >
                  {notifyPerm === 'granted' ? <Bell size={14} /> : notifyPerm === 'denied' ? <BellOff size={14} /> : <Bell size={14} />}
                  <span className="hidden sm:block">
                    {notifyPerm === 'granted' ? 'Reminders on' : notifyPerm === 'denied' ? 'Blocked' : 'Enable reminders'}
                  </span>
                </button>
              )}
              <button onClick={fetchMorningBrief} disabled={briefLoading} className="nb-btn-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 14px', minHeight: 44, alignSelf: 'flex-start' }}>
                <RefreshCw size={14} className={briefLoading ? 'animate-spin' : ''} />
                Refresh brief
              </button>
            </div>
          </div>
        </section>

        {aiError && (
          <div className="nb-card" style={{ background: '#fff0f3', borderLeft: '6px solid #e11d48', padding: '12px 14px', marginBottom: 16, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <AlertTriangle size={16} color="#e11d48" style={{ flexShrink: 0, marginTop: 2 }} />
            <p style={{ margin: 0, flex: 1, color: '#0c0c0a', fontSize: 13, lineHeight: 1.5 }}>{aiError}</p>
            <button onClick={() => setAiError(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B6B5E', display: 'flex', flexShrink: 0 }}>
              <X size={15} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-5">
          {[
            { label: 'Pending', value: pendingCount, icon: <CheckSquare size={14} />, accent: T.green },
            { label: 'Urgent', value: urgentCount, icon: <AlertTriangle size={14} />, accent: '#e11d48' },
            { label: 'Done today', value: completedToday, icon: <Clock size={14} />, accent: '#0891b2' },
          ].map(({ label, value, icon, accent }, index) => (
            <div key={label} className="nb-card nb-lift stagger-1" style={{ background: T.surface, borderLeft: `6px solid ${accent}`, padding: 14, animationDelay: `${index * 70}ms` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: accent, fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                {icon}
                {label}
              </div>
              <div className="tabular" style={{ marginTop: 8, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 'clamp(1.9rem, 6vw, 3rem)', lineHeight: 1 }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)] gap-4 sm:gap-5">
          <div className="space-y-4 sm:space-y-5">
            <MorningBrief brief={brief} loading={briefLoading} />

            <section className="nb-card zigzag-top" style={{ background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-4 border-b-2" style={{ borderColor: T.black }}>
                <div className="flex items-center gap-2">
                  <Calendar size={16} color={T.green} />
                  <h2 style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontSize: 18, color: T.text }}>Today&apos;s Schedule</h2>
                </div>
                <button onClick={runScheduler} disabled={schedulingLoading} className="nb-btn-black" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 12px', minHeight: 40 }}>
                  <Zap size={14} className={schedulingLoading ? 'animate-pulse' : ''} />
                  {schedulingLoading ? 'Scheduling...' : 'AI Schedule'}
                </button>
              </div>

              <div>
                {todaySlots.length === 0 ? (
                  <div style={{ padding: 20 }}>
                    <div className="nb-tag mb-3">No slots yet</div>
                    <p style={{ margin: 0, color: T.muted, fontSize: 14, lineHeight: 1.6 }}>Tap AI Schedule to plan around existing blocks. Once it fills, the timeline reads like a live board.</p>
                  </div>
                ) : (
                  todaySlots.map((slot, i) => (
                    <div key={slot.id} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 border-b-2 last:border-0" style={{ borderColor: T.black, background: i % 2 === 0 ? T.greenSoft : T.surface, animationDelay: `${i * 50}ms` }}>
                      <span className="nb-tag" style={{ minWidth: 74, justifyContent: 'center' }}>{slot.startTime}</span>
                      <span style={{ flex: 1, minWidth: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 14, lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{slot.taskTitle}</span>
                      {slot.aiScheduled && <span className="nb-stamp">AI</span>}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section className="nb-card zigzag-top" style={{ background: T.surface, overflow: 'hidden', ['--zz-color' as never]: T.surface } as CSSProperties}>
            <div className="flex items-center gap-2 px-4 sm:px-5 py-4 border-b-2" style={{ borderColor: T.black }}>
              <span className="relative flex w-2.5 h-2.5">
                <span className="absolute inline-flex w-full h-full rounded-full agent-pulse" style={{ backgroundColor: T.green, opacity: 0.35 }} />
                <span className="relative inline-flex w-2.5 h-2.5 rounded-full" style={{ backgroundColor: T.green }} />
              </span>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontSize: 18, color: T.text }}>Agent Activity</h2>
              <span className="nb-stamp ml-auto">LIVE</span>
            </div>
            <div className="max-h-[420px] overflow-y-auto">
              <AgentActivityFeed logs={agentLogs} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
