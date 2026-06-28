'use client';

import { type CSSProperties } from 'react';
import { Brain, Zap, Calendar, Bell, Code, CheckCircle } from 'lucide-react';

const T = {
  base: '#F5FFF7',
  surface: '#FFFFF9',
  black: '#0c0c0a',
  green: '#00C566',
  greenSoft: '#EDFBF1',
  muted: '#6B6B5E',
  text: '#0c0c0a',
};

const agents = [
  {
    icon: Brain,
    name: 'Brain Dump Agent',
    color: '#7c3aed',
    colorBg: '#f5f3ff',
    trigger: 'User types or speaks raw thoughts',
    output: 'Structured tasks with priorities, estimates, deadlines',
    prompt: `You are the Brain Dump agent for FlowAI.
Current time: {IST_TIMESTAMP}

Extract every distinct, actionable task from the user's brain dump.

Rules:
- Infer realistic time estimate (15–180 min) for each task
- Resolve relative dates → absolute YYYY-MM-DD
- Priority from urgency signals: urgent > high > medium > low
- Title: action verb first, max 60 chars
- Omit deadline if none implied — do NOT invent deadlines

Respond ONLY with valid JSON:
{
  "tasks": [{
    "title": "string",
    "description": "string",
    "estimatedMinutes": number,
    "priority": "urgent"|"high"|"medium"|"low",
    "deadline": "YYYY-MM-DD (omit if none)"
  }],
  "summary": "string"
}`,
    techniques: ['Time grounding (IST injection)', 'Zero-hallucination deadline rule', 'Action-verb title enforcement', 'Structured JSON output'],
  },
  {
    icon: Zap,
    name: 'Decomposer Agent',
    color: '#0891b2',
    colorBg: '#ecfeff',
    trigger: 'User adds a high-level goal',
    output: 'Ordered subtask stack with milestones',
    prompt: `You are the Goal Decomposer agent for FlowAI.

Break this goal into concrete, ordered subtasks a student can execute.

Goal: {GOAL_TITLE}
Context: {GOAL_DESC}
Deadline: {DEADLINE}

Rules:
- 4–8 subtasks, sequenced logically (learn before build, build before test)
- Each task: realistic estimate (20–120 min), clear priority
- First task must be startable today with no prerequisites

Respond with valid JSON: { tasks: [...], reasoning: "string" }`,
    techniques: ['Sequential ordering constraint', 'Startability guarantee', 'Milestone-aware decomposition', 'Deadline-aware sizing'],
  },
  {
    icon: Calendar,
    name: 'Scheduler Agent',
    color: '#059669',
    colorBg: '#ecfdf5',
    trigger: 'User runs "Schedule my day"',
    output: 'Time-blocked calendar slots for today',
    prompt: `You are the Scheduler agent for FlowAI.

Today: {TODAY_IST}
Pending tasks (JSON): {TASKS}
Existing slots: {EXISTING_SLOTS}

Pack as many tasks as possible into today (8am–10pm) without overlap.
Prioritize: urgent > high > medium > low.
Respect estimated durations. Leave 10-min buffers between tasks.

Return: { slots: [{ taskId, startTime, endTime, date }] }`,
    techniques: ['Real-time IST awareness', 'Priority-weighted packing', 'Buffer insertion', 'Conflict avoidance'],
  },
  {
    icon: Bell,
    name: 'Reminder Agent',
    color: '#d97706',
    colorBg: '#fffbeb',
    trigger: 'User clicks remind on a task',
    output: 'Personalized contextual nudge + action hint',
    prompt: `You are the Reminder agent for FlowAI.

Task: {TASK_TITLE}
Description: {TASK_DESC}
Priority: {PRIORITY}
Current time: {IST_TIMESTAMP}

Write a short, human motivational reminder (1–2 sentences).
Then give a single concrete action hint to start right now.

JSON: { message: "string", actionHint: "string" }`,
    techniques: ['Context-aware tone (urgent vs medium)', 'Concrete first-action generation', 'Time-sensitive framing'],
  },
];

const highlights = [
  { label: 'Gemini model', value: 'gemini-2.0-flash' },
  { label: 'Total agents', value: '4' },
  { label: 'Avg response', value: '< 2s' },
  { label: 'JSON enforcement', value: '100%' },
  { label: 'Fallback keys', value: '2 (resilient)' },
  { label: 'Date grounding', value: 'IST realtime' },
];

export default function ShowcasePage() {
  return (
    <div style={{ background: T.base, minHeight: '100vh' }}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 lg:py-10">

        {/* Header */}
        <section className="nb-card zigzag-bottom" style={{ background: T.surface, ['--zz-color' as never]: T.surface } as CSSProperties}>
          <div className="p-5 sm:p-6">
            <div className="nb-stamp mb-3" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Code size={11} /> Google AI Studio Showcase
            </div>
            <h1 style={{ margin: 0, color: T.text, fontFamily: 'var(--font-brutal)', fontSize: 'clamp(1.8rem, 5vw, 2.8rem)', lineHeight: 0.95, letterSpacing: '-0.04em' }}>
              How FlowAI uses Gemini
            </h1>
            <p style={{ marginTop: 10, color: T.muted, fontSize: 14, lineHeight: 1.6, maxWidth: 520 }}>
              FlowAI runs 4 specialized Gemini agents, each with prompt-engineered system instructions, structured JSON outputs, and real-time time grounding.
            </p>

            {/* Stats row */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-5">
              {highlights.map((h) => (
                <div key={h.label} className="nb-card-flat" style={{ padding: '8px 10px', textAlign: 'center' }}>
                  <p style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontSize: 16, fontWeight: 800, color: T.green }}>{h.value}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 10, color: T.muted, fontFamily: 'var(--font-mono)', lineHeight: 1.3 }}>{h.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Resilient client callout */}
        <div className="nb-card mt-5 fade-up" style={{ background: '#0c0c0a', padding: '14px 16px' }}>
          <p style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: 12, color: '#00C566', lineHeight: 1.6 }}>
            <span style={{ opacity: 0.5 }}>// gemini.ts — multi-key resilient client</span>{'\n'}
            {`const keys = [GEMINI_KEY, GEMINI_KEY_2].filter(Boolean);`}{'\n'}
            {`// On 429/403: auto-rotates to next key, retries once`}{'\n'}
            {`// Structured output: JSON.parse() with markdown-strip fallback`}
          </p>
        </div>

        {/* Agent cards */}
        <div className="space-y-5 mt-5">
          {agents.map((agent, i) => {
            const Icon = agent.icon;
            return (
              <div key={agent.name} className="nb-card fade-up" style={{ background: T.surface, animationDelay: `${i * 80}ms` }}>
                {/* Agent header */}
                <div className="flex items-center gap-3 px-4 sm:px-5 py-4 border-b-2" style={{ borderColor: T.black, background: agent.colorBg }}>
                  <div style={{ width: 36, height: 36, background: agent.color, border: `2px solid ${T.black}`, boxShadow: `3px 3px 0 ${T.black}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={17} color="white" />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontFamily: 'var(--font-brutal)', fontSize: 15, fontWeight: 800, color: T.text }}>{agent.name}</p>
                    <p style={{ margin: 0, fontSize: 11, color: T.muted, fontFamily: 'var(--font-mono)' }}>trigger: {agent.trigger}</p>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* Output */}
                  <div className="flex items-start gap-2">
                    <CheckCircle size={14} color={T.green} style={{ marginTop: 2, flexShrink: 0 }} />
                    <p style={{ margin: 0, fontSize: 13, color: T.text, lineHeight: 1.5 }}><strong>Output:</strong> {agent.output}</p>
                  </div>

                  {/* Techniques */}
                  <div>
                    <p style={{ margin: '0 0 6px', fontSize: 11, fontFamily: 'var(--font-mono)', color: T.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Prompt techniques</p>
                    <div className="flex flex-wrap gap-2">
                      {agent.techniques.map((t) => (
                        <span key={t} className="nb-tag" style={{ fontSize: 10 }}>{t}</span>
                      ))}
                    </div>
                  </div>

                  {/* Prompt preview */}
                  <div>
                    <p style={{ margin: '0 0 6px', fontSize: 11, fontFamily: 'var(--font-mono)', color: T.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>System prompt (excerpt)</p>
                    <pre style={{ margin: 0, padding: '12px 14px', background: '#0c0c0a', color: '#00C566', fontSize: 11, lineHeight: 1.7, fontFamily: 'var(--font-mono)', overflowX: 'auto', border: `2px solid ${T.black}`, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {agent.prompt}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom note */}
        <div className="nb-card mt-5 fade-up" style={{ background: T.greenSoft, borderLeft: `6px solid ${T.green}`, padding: '14px 16px' }}>
          <p style={{ margin: 0, fontSize: 13, color: T.text, lineHeight: 1.6 }}>
            All prompts were iteratively refined in <strong>Google AI Studio</strong> before being integrated. Structured JSON outputs are enforced with a custom <code style={{ fontFamily: 'var(--font-mono)', background: T.surface, padding: '1px 4px', border: '1px solid #ccc' }}>parseModelJSON()</code> function that strips markdown fences and validates schema before returning to the UI.
          </p>
        </div>

      </div>
    </div>
  );
}
