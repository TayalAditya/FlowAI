/**
 * Browser notification layer — FlowAI's billing-free "Reminder agent" surface.
 *
 * The Reminder agent generates context-aware nudges (via Gemini); this module
 * is how those nudges actually reach the user even when they're not staring at
 * the dashboard. No backend, no email service, no Cloud Functions — works fully
 * on the static Firebase Hosting (Spark) deploy.
 *
 * Two ways notifications fire:
 *  1. On-demand — when the user taps "Remind me", we surface the AI nudge as a
 *     real OS notification.
 *  2. Deadline watcher — a lightweight client-side loop checks tasks against
 *     their deadlines and fires a nudge when one crosses a threshold, once per
 *     task (deduped in localStorage so reloads don't re-spam).
 */

import { Task } from './types';

export type NotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported';

const SENT_KEY = 'flowai_notified_tasks';

function supported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getPermission(): NotifyPermission {
  if (!supported()) return 'unsupported';
  return Notification.permission as NotifyPermission;
}

/** Ask the browser for notification permission. Safe to call repeatedly. */
export async function requestPermission(): Promise<NotifyPermission> {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission as NotifyPermission;
  }
  try {
    const result = await Notification.requestPermission();
    return result as NotifyPermission;
  } catch {
    return Notification.permission as NotifyPermission;
  }
}

/** Fire a notification now. No-op (returns false) if not permitted. */
export function notify(title: string, body: string, tag?: string): boolean {
  if (!supported() || Notification.permission !== 'granted') return false;
  try {
    const n = new Notification(title, {
      body,
      tag,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      requireInteraction: false,
    });
    // Clicking the nudge focuses the app.
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

// ── Dedup store: don't nudge the same task twice ────────────────
function loadSent(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function markSent(key: string) {
  if (typeof window === 'undefined') return;
  const sent = loadSent();
  sent[key] = Date.now();
  // prune entries older than 7 days so the store can't grow forever
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const k of Object.keys(sent)) {
    if (sent[k] < cutoff) delete sent[k];
  }
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {
    /* quota — ignore */
  }
}

function alreadySent(key: string): boolean {
  return key in loadSent();
}

/**
 * Scan tasks and fire a nudge for anything due soon or overdue that we haven't
 * already nudged about. Returns the number of notifications sent.
 *
 * Thresholds (per incomplete task with a deadline):
 *  - overdue            → "is overdue" nudge
 *  - due within 24h     → "due soon" nudge
 */
export function checkDeadlines(tasks: Task[]): number {
  if (!supported() || Notification.permission !== 'granted') return 0;

  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  let fired = 0;

  for (const t of tasks) {
    if (t.status === 'completed' || !t.deadline) continue;
    const due = new Date(t.deadline).getTime();
    if (Number.isNaN(due)) continue;

    const diff = due - now;
    let bucket: string | null = null;
    let title = '';
    let body = '';

    if (diff < 0) {
      bucket = 'overdue';
      title = '⚠️ Task overdue';
      body = `"${t.title}" passed its deadline. Knock it out or reschedule.`;
    } else if (diff <= DAY) {
      bucket = 'soon';
      const hrs = Math.max(1, Math.round(diff / (60 * 60 * 1000)));
      title = '⏰ Deadline approaching';
      body = `"${t.title}" is due in ~${hrs}h. A FlowAI agent flagged it as ${t.priority}.`;
    }

    if (bucket) {
      const key = `${t.id}:${bucket}`;
      if (!alreadySent(key)) {
        if (notify(title, body, key)) {
          markSent(key);
          fired++;
        }
      }
    }
  }
  return fired;
}
