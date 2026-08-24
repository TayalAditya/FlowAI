# FlowAI — From Chaos to Action

> **Vibe2Ship Hackathon · Coding Ninjas × Google · June 2026**

FlowAI is an AI-powered productivity system that converts unstructured thoughts into a smart, scheduled task plan — in real time.

---

## The Problem

Students and professionals lose **30–40% of their ideas and intentions** because the gap between "thinking something" and "scheduling it" is too wide. Calendar apps require structure you don't have yet. To-do apps require energy you've already spent. Notes go nowhere.

**Thinking ≠ Doing.** FlowAI bridges that gap.

---

## The Solution

FlowAI uses an **agentic loop** — not passive scheduling — to actively turn your mental chaos into an executable task plan.

| Traditional Productivity App | FlowAI |
|---|---|
| You structure your thoughts first | You dump raw thoughts, AI structures them |
| Manual scheduling | AI schedules tasks into time slots |
| Static reminders | Context-aware AI nudges |
| One big goal, you break it down | AI decomposes goals into subtasks |

---

## Flagship Feature: Brain Dump

The core insight: **the best capture method is zero-friction capture.**

You type (or speak) everything on your mind, exactly as it comes — messy, unordered, incomplete:

> *"gotta finish DBMS assignment by tomorrow, call mom, prep for Cisco OA this week, buy groceries, and review the React PR before standup"*

FlowAI's Brain Dump agent (powered by Gemini) extracts:
- **5 distinct tasks** with titles, priorities, and time estimates
- **Inferred deadlines** from relative time cues ("tomorrow", "this week")
- **Priority ranking** from urgency signals ("asap", "by Friday")

### Voice Capture
Brain Dump also supports **live voice input** via Web Speech API. Speak your thoughts hands-free on mobile — the transcript feeds directly into the AI extractor.

---

## How It Works: The Agentic Loop

```
User Thought → Brain Dump Agent → Task List
     ↓                                ↓
Goal Input → Decomposer Agent → Subtask Stack → Scheduler Agent → Time Slots
                                                      ↓
                                            Reminder Agent → Contextual Nudge
```

FlowAI runs **4 specialized Gemini agents**, each with a distinct role:

| Agent | Role | Trigger |
|---|---|---|
| **Brain Dump** | Extracts tasks from unstructured text/voice | User types/speaks a brain dump |
| **Decomposer** | Breaks a big goal into ordered subtasks | User adds a new goal |
| **Scheduler** | Fills calendar slots based on task urgency | User runs scheduler |
| **Reminder** | Generates context-aware nudge for a task | User requests a reminder |

---

## Google AI Studio — Prompt Engineering Showcase

All agents use **Gemini 2.0 Flash** via Google AI Studio with carefully engineered structured prompts.

### Brain Dump Prompt Design
```
You are the Brain Dump agent for FlowAI.
Current time: {IST timestamp}  ← time-grounded for relative date resolution
...
Rules:
- Infer realistic time estimates (15–180 min)
- Resolve relative dates ("tomorrow") → absolute YYYY-MM-DD
- Priority from urgency signals: urgent > high > medium > low
- Title: action verb first, max 60 chars
...
Respond ONLY with valid JSON: { tasks: [...], summary: "..." }
```

**Key techniques used:**
- **Time grounding** — inject current IST time so "this Friday" resolves correctly
- **Structured output** — JSON schema enforced, with graceful fallback parsing
- **Zero-hallucination deadline rule** — agent omits deadline if none implied (no invented dates)
- **Action-verb titles** — prompt enforces verb-first naming for scannable task lists

### Resilient Gemini Client
```typescript
// Multi-key fallback: tries primary key, falls back to secondary on 429/403
export function getModel(modelName = 'gemini-2.0-flash') {
  const keys = [PRIMARY_KEY, FALLBACK_KEY].filter(Boolean);
  // tries each key in sequence until one succeeds
}
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React, TypeScript |
| Styling | Tailwind CSS v4, custom Neo-Brutalist design system |
| AI | Google Gemini 2.0 Flash (via `@google/generative-ai`) |
| Auth | Firebase Authentication (Google OAuth) |
| Database | Firestore (real-time listeners) |
| Hosting | Firebase Hosting (Spark plan — billing-free) |
| Voice | Web Speech API (browser-native, zero cost) |

---

## Key Metrics (Demo Scenario)

- Brain dump → structured tasks: **< 2 seconds** (Gemini 2.0 Flash)
- Goal → subtask breakdown: **< 3 seconds** (5–8 tasks generated)
- Time slots scheduled: **< 1 second** (rule-based + AI ordering)
- Voice → text → tasks: **hands-free, zero typing**

---

## Setup

```bash
git clone <repo>
cd flowai
npm install

# Add your Gemini key
echo "NEXT_PUBLIC_GEMINI_KEY=your_key_here" > .env.local

npm run dev
# → http://localhost:3000
```

**Live demo:** deployed on Firebase Hosting

---

## Submission Material

- [Project description (PDF)](docs/submission/flowai-description.pdf)
- [Project description source (LaTeX)](docs/submission/flowai-description.tex)

---

## Why FlowAI Wins

1. **Unique capture paradigm** — Brain Dump is the inverse of a calendar. Nobody else is doing this.
2. **Agentic, not passive** — 4 agents collaborate; the app acts on your behalf, not just displays data.
3. **Real Google AI Studio usage** — not a wrapper. Prompt engineering, structured outputs, time grounding, multi-key resilience.
4. **Ships on Google Cloud** — Firebase Hosting, Firestore, Google Auth. Full Google stack.
5. **Zero-to-shipped in 48 hours** — solo build, production-ready, real users can sign in today.
