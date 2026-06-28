'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import TaskCard from '@/components/TaskCard';
import AgentBadge from '@/components/AgentBadge';
import { listenTasks, createTask, updateTask, deleteTask, deleteSlotsForTask, logAgentAction } from '@/lib/firestore';
import { decomposeGoal } from '@/lib/agents/decompose';
import { generateContextReminder } from '@/lib/agents/reminder';
import { brainDump, BrainDumpResult } from '@/lib/agents/braindump';
import { notify, getPermission, requestPermission } from '@/lib/notifications';
import { Task, TaskPriority } from '@/lib/types';
import { Plus, Zap, ChevronDown, ChevronRight, X, Brain, Check, Mic, MicOff } from 'lucide-react';
import { priorityConfig, formatDuration } from '@/lib/utils';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';

const T = {
  base: '#F5FFF7',
  surface: '#FFFFF9',
  black: '#0c0c0a',
  green: '#00C566',
  greenSoft: '#EDFBF1',
  muted: '#6B6B5E',
  text: '#0c0c0a',
};

interface GoalGroup {
  id: string;
  title: string;
  tasks: Task[];
}

export default function TasksPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [decomposing, setDecomposing] = useState(false);
  const [reminder, setReminder] = useState<{ message: string; actionHint: string } | null>(null);
  const [reminderVisible, setReminderVisible] = useState(false);

  // Brain Dump
  const [showBrainDump, setShowBrainDump] = useState(false);
  const [dumpText, setDumpText] = useState('');
  const [dumping, setDumping] = useState(false);
  const [dumpResult, setDumpResult] = useState<BrainDumpResult | null>(null);
  const [dumpSelected, setDumpSelected] = useState<Record<number, boolean>>({});
  const [savingDump, setSavingDump] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Voice Capture
  const { transcript, isListening, isSupported: voiceSupported, startListening, stopListening, resetTranscript, error: voiceError } = useSpeechRecognition();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    return listenTasks(user.uid, setTasks);
  }, [user]);

  const handleDecomposeGoal = async () => {
    if (!user || !goalTitle.trim()) return;
    setDecomposing(true);
    setAiError(null);
    try {
      const data = await decomposeGoal(goalTitle, goalDesc, goalDeadline || undefined);
      const goalId = `goal_${Date.now()}`;

      for (const t of data.tasks ?? []) {
        await createTask(user.uid, {
          goalId,
          title: t.title,
          description: t.description,
          status: 'pending',
          priority: t.priority as TaskPriority,
          deadline: goalDeadline || undefined,
          estimatedMinutes: t.estimatedMinutes,
          aiGenerated: true,
        });
      }

      await logAgentAction(user.uid, {
        agent: 'decomposer',
        action: `Decomposed "${goalTitle}" → ${data.tasks?.length ?? 0} tasks`,
        detail: data.reasoning ?? '',
        timestamp: new Date().toISOString(),
      });

      setGoalTitle('');
      setGoalDesc('');
      setGoalDeadline('');
      setShowAddGoal(false);
      setExpanded((prev) => ({ ...prev, [goalId]: true }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setDecomposing(false);
    }
  };

  // Sync voice transcript to dumpText
  useEffect(() => {
    if (transcript) {
      setDumpText(transcript);
    }
  }, [transcript]);

  const handleBrainDump = async () => {
    if (!user || !dumpText.trim()) return;
    setDumping(true);
    setDumpResult(null);
    setAiError(null);
    try {
      const data = await brainDump(dumpText);
      setDumpResult(data);
      // pre-select all extracted tasks
      const sel: Record<number, boolean> = {};
      (data.tasks ?? []).forEach((_, i) => { sel[i] = true; });
      setDumpSelected(sel);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    } finally {
      setDumping(false);
    }
  };

  const handleVoiceToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleCloseBrainDump = () => {
    setShowBrainDump(false);
    setDumpText('');
    setDumpResult(null);
    setDumpSelected({});
    setAiError(null);
    if (isListening) stopListening();
    resetTranscript();
  };

  const handleSaveDump = async () => {
    if (!user || !dumpResult) return;
    const chosen = (dumpResult.tasks ?? []).filter((_, i) => dumpSelected[i]);
    if (!chosen.length) return;
    setSavingDump(true);
    try {
      const goalId = `dump_${Date.now()}`;
      for (const t of chosen) {
        await createTask(user.uid, {
          goalId,
          title: t.title,
          description: t.description,
          status: 'pending',
          priority: t.priority,
          deadline: t.deadline || undefined,
          estimatedMinutes: t.estimatedMinutes,
          aiGenerated: true,
        });
      }
      await logAgentAction(user.uid, {
        agent: 'decomposer',
        action: `Brain dump → ${chosen.length} tasks`,
        detail: dumpResult.summary ?? '',
        timestamp: new Date().toISOString(),
      });
      setDumpText('');
      setDumpResult(null);
      setDumpSelected({});
      setShowBrainDump(false);
      setExpanded((prev) => ({ ...prev, [goalId]: true }));
    } finally {
      setSavingDump(false);
    }
  };

  const handleComplete = async (id: string) => {
    if (!user) return;
    await updateTask(user.uid, id, { status: 'completed', completedAt: new Date().toISOString() });
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    await deleteTask(user.uid, id);
    // also remove any schedule slots that were created for this task
    await deleteSlotsForTask(user.uid, id);
  };

  const handleRemind = async (task: Task) => {
    if (!user) return;
    setAiError(null);
    try {
      const data = await generateContextReminder(task);
      setReminder(data);
      setReminderVisible(true);
      // Also push it as a real OS notification so the nudge lands even off-tab.
      if (getPermission() === 'default') await requestPermission();
      notify(`FlowAI · ${task.title}`, `${data.message} → ${data.actionHint}`, `remind:${task.id}`);
      await logAgentAction(user.uid, {
        agent: 'reminder',
        action: `Generated reminder for "${task.title}"`,
        detail: data.actionHint ?? '',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI is unavailable right now.');
    }
  };

  // Group by goalId
  const groups: GoalGroup[] = [];
  const goalMap: Record<string, GoalGroup> = {};
  const ungrouped: Task[] = [];

  tasks.forEach((t) => {
    if (t.goalId) {
      if (!goalMap[t.goalId]) {
        goalMap[t.goalId] = { id: t.goalId, title: '', tasks: [] };
        groups.push(goalMap[t.goalId]);
      }
      goalMap[t.goalId].tasks.push(t);
    } else {
      ungrouped.push(t);
    }
  });

  const deadlineMs = (d?: string) => d ? new Date(d).getTime() : Infinity;

  // Sort tasks within each group: nearest deadline first, no deadline last
  groups.forEach((g) => {
    g.tasks.sort((a, b) => deadlineMs(a.deadline) - deadlineMs(b.deadline));
    // Use the task with nearest deadline (or first alphabetically) as group title
    const representative = g.tasks.find(t => t.deadline) ?? g.tasks[0];
    const raw = representative?.title ?? 'Untitled';
    g.title = raw.length > 50 ? raw.substring(0, 50) + '…' : raw;
  });

  // Sort groups: nearest deadline first (based on nearest deadline task in each group)
  groups.sort((a, b) => {
    const aNearest = Math.min(...a.tasks.map(t => deadlineMs(t.deadline)));
    const bNearest = Math.min(...b.tasks.map(t => deadlineMs(t.deadline)));
    return aNearest - bNearest;
  });

  // Sort ungrouped tasks the same way
  ungrouped.sort((a, b) => deadlineMs(a.deadline) - deadlineMs(b.deadline));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: T.base }}>
        <div className="w-8 h-8 animate-spin" style={{ border: `2px solid ${T.black}`, borderTopColor: 'transparent', background: T.green, borderRadius: 2 }} />
      </div>
    );
  }

  return (
    <div style={{ background: T.base, minHeight: '100vh' }}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 lg:py-8">
        <section className="nb-card zigzag-bottom" style={{ background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 p-4 sm:p-5">
            <div>
              <div className="nb-stamp mb-3">Tasks</div>
              <h1 style={{ margin: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 'clamp(2rem, 5vw, 3.2rem)', lineHeight: 0.95, letterSpacing: '-0.05em' }}>Build the goal tree</h1>
              <p style={{ marginTop: 10, color: T.muted, fontSize: 14, lineHeight: 1.6 }}>{tasks.filter((t) => t.status !== 'completed').length} pending tasks, grouped by goal.</p>
            </div>
            <div className="flex items-center gap-2" style={{ alignSelf: 'flex-start' }}>
              <button onClick={() => { setShowBrainDump(true); setShowAddGoal(false); }} className="nb-btn-black" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 14px', minHeight: 44 }}>
                <Brain size={15} />
                <span className="hidden sm:block">Brain Dump</span>
                <span className="sm:hidden">Dump</span>
              </button>
              <button onClick={() => { setShowAddGoal(true); setShowBrainDump(false); }} className="nb-btn-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 14px', minHeight: 44 }}>
                <Plus size={15} />
                <span className="hidden sm:block">Add Goal</span>
                <span className="sm:hidden">Goal</span>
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

        {showBrainDump && (
          <section className="nb-card zigzag-top fade-up" style={{ marginTop: 16, background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b-2" style={{ borderColor: T.black }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="nb-stamp" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Brain size={12} /> Brain Dump</span>
                <span style={{ color: T.muted, fontSize: 12, fontFamily: 'var(--font-mono)' }}>Type or speak — AI sorts it into tasks.</span>
              </div>
              <button onClick={handleCloseBrainDump} style={{ color: T.muted, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: 16 }} className="space-y-3">
              {voiceError && (
                <div className="nb-card" style={{ background: '#fff9e6', borderLeft: '4px solid #f59e0b', padding: '10px 12px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <span style={{ fontSize: 12, color: '#92400e' }}>⚠️</span>
                  <p style={{ margin: 0, flex: 1, color: '#92400e', fontSize: 12, lineHeight: 1.4 }}>{voiceError}</p>
                </div>
              )}

              <div style={{ position: 'relative' }}>
                <textarea
                  value={dumpText}
                  onChange={(e) => setDumpText(e.target.value)}
                  placeholder={isListening ? 'Listening... speak naturally' : 'Type or click mic to speak...\n\ne.g. "Finish DBMS assignment by tomorrow, prep for Cisco OA this week, call mom tonight, buy groceries, and review the React PR before standup."'}
                  className="nb-input w-full"
                  style={{ padding: '12px 14px', paddingRight: voiceSupported ? 52 : 14, minHeight: 120, fontSize: 14, lineHeight: 1.6, resize: 'vertical', fontFamily: 'var(--font-sans)' }}
                />
                {voiceSupported && (
                  <button
                    onClick={handleVoiceToggle}
                    disabled={dumping}
                    className={isListening ? 'nb-btn-green' : 'nb-btn-ghost'}
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      width: 36,
                      height: 36,
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minHeight: 36,
                      animation: isListening ? 'pulse 1.5s ease-in-out infinite' : 'none',
                    }}
                    title={isListening ? 'Stop recording' : 'Start voice input'}
                  >
                    {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>
                )}
              </div>

              {!dumpResult && (
                <button onClick={handleBrainDump} disabled={!dumpText.trim() || dumping} className="nb-btn-black w-full" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 14px', minHeight: 46 }}>
                  <Zap size={14} className={dumping ? 'animate-pulse' : ''} />
                  {dumping ? 'Reading your mind...' : 'Extract tasks with AI'}
                </button>
              )}

              {dumpResult && (
                <div className="space-y-3 fade-up">
                  <p style={{ margin: 0, fontSize: 12, color: T.muted, fontFamily: 'var(--font-mono)' }}>{dumpResult.summary}</p>
                  {(dumpResult.tasks ?? []).length === 0 ? (
                    <p style={{ margin: 0, fontSize: 14, color: T.muted }}>Nothing actionable found — try adding more detail.</p>
                  ) : (
                    <div className="space-y-2">
                      {dumpResult.tasks.map((t, i) => {
                        const on = dumpSelected[i];
                        const pc = priorityConfig[t.priority];
                        return (
                          <button
                            key={i}
                            onClick={() => setDumpSelected((p) => ({ ...p, [i]: !on }))}
                            className="w-full text-left nb-card-sm"
                            style={{ padding: 12, display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', background: on ? T.greenSoft : T.surface, opacity: on ? 1 : 0.55, transition: 'all 0.1s' }}
                          >
                            <span style={{ flexShrink: 0, width: 20, height: 20, marginTop: 1, border: `2px solid ${T.black}`, borderRadius: 2, background: on ? T.green : T.surface, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {on && <Check size={13} color={T.black} strokeWidth={3} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontSize: 14, fontWeight: 700, color: T.text, lineHeight: 1.3 }}>{t.title}</p>
                              <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 4 }}>
                                <span className={pc.color} style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, textTransform: 'uppercase' }}>{pc.label}</span>
                                <span style={{ fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)' }}>· {formatDuration(t.estimatedMinutes)}</span>
                                {t.deadline && <span style={{ fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)' }}>· due {t.deadline}</span>}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button onClick={() => { setDumpResult(null); }} className="nb-btn-ghost" style={{ padding: '11px 14px', minHeight: 44 }}>
                      ← Re-dump
                    </button>
                    <button onClick={handleSaveDump} disabled={savingDump || Object.values(dumpSelected).filter(Boolean).length === 0} className="nb-btn-green flex-1" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 14px', minHeight: 46 }}>
                      <Check size={15} strokeWidth={2.5} />
                      {savingDump ? 'Adding...' : `Add ${Object.values(dumpSelected).filter(Boolean).length} tasks`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {showAddGoal && (
          <section className="nb-card zigzag-top" style={{ marginTop: 16, background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b-2" style={{ borderColor: T.black }}>
              <div className="flex items-center gap-2 flex-wrap">
                <AgentBadge agent="decomposer" active={decomposing} />
                <span style={{ color: T.muted, fontSize: 12, fontFamily: 'var(--font-mono)' }}>Break this goal into actionable steps.</span>
              </div>
              <button onClick={() => setShowAddGoal(false)} style={{ color: T.muted, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}>
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: 16 }} className="space-y-3">
              <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="What's your goal? e.g. Crack FAANG interview" className="nb-input w-full" style={{ padding: '12px 14px', minHeight: 46, fontSize: 14 }} />
              <input value={goalDesc} onChange={(e) => setGoalDesc(e.target.value)} placeholder="Any context? (optional)" className="nb-input w-full" style={{ padding: '12px 14px', minHeight: 46, fontSize: 14 }} />
              <input type="date" value={goalDeadline} onChange={(e) => setGoalDeadline(e.target.value)} className="nb-input w-full" style={{ padding: '12px 14px', minHeight: 46, fontSize: 14, color: goalDeadline ? T.text : T.muted }} />
              <button onClick={handleDecomposeGoal} disabled={!goalTitle.trim() || decomposing} className="nb-btn-black w-full" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 14px', minHeight: 46 }}>
                <Zap size={14} className={decomposing ? 'animate-pulse' : ''} />
                {decomposing ? 'Decomposing...' : 'Decompose with AI'}
              </button>
            </div>
          </section>
        )}

        {reminderVisible && reminder && (
          <section className="nb-card nb-lift" style={{ marginTop: 16, background: T.greenSoft, borderLeft: `6px solid ${T.green}` }}>
            <div style={{ padding: 16 }} className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="mb-2"><AgentBadge agent="reminder" active /></div>
                <p style={{ margin: 0, color: T.text, fontSize: 14, lineHeight: 1.6 }}>{reminder.message}</p>
                <p style={{ margin: '8px 0 0', color: T.green, fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 700 }}>→ {reminder.actionHint}</p>
              </div>
              <button onClick={() => setReminderVisible(false)} style={{ color: T.muted, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}>
                <X size={15} />
              </button>
            </div>
          </section>
        )}

        <div className="space-y-3 sm:space-y-4 mt-4 sm:mt-5">
          {groups.map((group, index) => {
            const isOpen = expanded[group.id] !== false;
            const done = group.tasks.filter((t) => t.status === 'completed').length;
            const progress = group.tasks.length ? (done / group.tasks.length) * 100 : 0;
            return (
              <div key={group.id} className="nb-card nb-lift fade-up" style={{ background: T.surface, animationDelay: `${index * 60}ms` }}>
                <button onClick={() => setExpanded((prev) => ({ ...prev, [group.id]: !isOpen }))} className="w-full flex items-center gap-2 px-4 sm:px-5 py-4 text-left" style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}>
                  {isOpen ? <ChevronDown size={15} style={{ color: T.muted, flexShrink: 0 }} /> : <ChevronRight size={15} style={{ color: T.muted, flexShrink: 0 }} />}
                  <span style={{ flex: 1, minWidth: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 15, lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.title}</span>
                  <span className="nb-stamp">AI</span>
                  <span style={{ color: T.muted, fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700 }}>{done}/{group.tasks.length}</span>
                </button>
                <div style={{ height: 4, background: T.greenSoft, borderTop: `2px solid ${T.black}` }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: T.green }} />
                </div>
                {isOpen && (
                  <div style={{ padding: 12 }} className="space-y-2">
                    {group.tasks.map((task) => (
                      <TaskCard key={task.id} task={task} onComplete={handleComplete} onDelete={handleDelete} onRemind={handleRemind} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {ungrouped.map((task) => (
            <TaskCard key={task.id} task={task} onComplete={handleComplete} onDelete={handleDelete} onRemind={handleRemind} />
          ))}

          {tasks.length === 0 && !showAddGoal && (
            <div className="text-center py-14 sm:py-16 nb-card" style={{ background: T.surface, padding: 20 }}>
              <div style={{ width: 64, height: 64, margin: '0 auto 16px', background: T.greenSoft, border: `2px solid ${T.black}`, boxShadow: `4px 4px 0 ${T.black}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Zap size={24} color={T.green} />
              </div>
              <p style={{ margin: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 18, fontWeight: 700 }}>No tasks yet.</p>
              <p style={{ margin: '8px 0 0', color: T.muted, fontSize: 14, lineHeight: 1.6 }}>Add a goal and let the decomposer turn it into a usable task stack.</p>
              <button onClick={() => setShowAddGoal(true)} className="nb-btn-green" style={{ marginTop: 18, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', minHeight: 42 }}>
                <Plus size={14} /> Add your first goal
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
