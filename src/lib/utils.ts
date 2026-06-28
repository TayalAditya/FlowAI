import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { TaskPriority, TaskStatus, AgentType } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const IST = 'Asia/Kolkata';

/** Returns today's date string in YYYY-MM-DD format in IST */
export function todayIST(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: IST });
}

/** Returns current hour (0-23) in IST */
export function currentHourIST(): number {
  return parseInt(new Date().toLocaleString('en-US', { timeZone: IST, hour: 'numeric', hour12: false }), 10);
}

/** Returns IST datetime string like "Friday, June 27" */
export function todayLabelIST(): string {
  return new Date().toLocaleDateString('en-US', { timeZone: IST, weekday: 'long', month: 'long', day: 'numeric' });
}

/** Returns current IST time as "HH:MM (IST)" for AI prompts */
export function nowISTLabel(): string {
  const t = new Date().toLocaleString('en-US', { timeZone: IST, hour: '2-digit', minute: '2-digit', hour12: false });
  const d = new Date().toLocaleDateString('en-CA', { timeZone: IST });
  return `${d} at ${t} IST`;
}

/** Formats minutes into human-readable duration: 30 → "30m", 90 → "1h 30m", 60 → "1h" */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function getRelativeTime(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  const hours = Math.round(diff / 3600000);
  const days = Math.round(diff / 86400000);
  if (days > 1) return `${days}d left`;
  if (days === 1) return 'Tomorrow';
  if (hours > 0) return `${hours}h left`;
  if (hours < 0) return `${Math.abs(hours)}h overdue`;
  return 'Due now';
}

export const priorityConfig: Record<TaskPriority, { label: string; color: string }> = {
  low: { label: 'Low', color: 'text-slate-400' },
  medium: { label: 'Medium', color: 'text-blue-400' },
  high: { label: 'High', color: 'text-violet-400' },
  urgent: { label: 'Urgent', color: 'text-amber-400' },
};

export const statusConfig: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: 'text-slate-400', bg: 'bg-slate-800' },
  in_progress: { label: 'In Progress', color: 'text-cyan-400', bg: 'bg-cyan-950' },
  completed: { label: 'Done', color: 'text-emerald-400', bg: 'bg-emerald-950' },
  overdue: { label: 'Overdue', color: 'text-red-400', bg: 'bg-red-950' },
};

export interface EnergyProfile {
  id: string;
  label: string;
  emoji: string;
  description: string;
  prompt: string;
}

export const ENERGY_PROFILES: EnergyProfile[] = [
  {
    id: 'morning',
    label: 'Morning Peak',
    emoji: '🌅',
    description: 'Best focus 8–11am, drops after lunch',
    prompt: 'User peaks in the morning (8am–11am). Schedule hard/urgent tasks in that window. Schedule light/admin tasks 2pm–5pm. Evening (6pm+) for moderate tasks.',
  },
  {
    id: 'evening',
    label: 'Night Owl',
    emoji: '🦉',
    description: 'Energy picks up from 7pm, late is best',
    prompt: 'User is a night owl — peaks in the evening (7pm–11pm). Schedule the most demanding tasks after 7pm. Morning slots (8–11am) for lighter prep/review tasks. Afternoon for moderate work.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    emoji: '⚖️',
    description: 'Steady energy through the day',
    prompt: 'User has consistent energy throughout the day with a slight dip after lunch (1–3pm). Avoid scheduling the hardest tasks 1–3pm; otherwise distribute evenly.',
  },
  {
    id: 'afternoon',
    label: 'Afternoon Focus',
    emoji: '☀️',
    description: 'Hits stride from 2pm onwards',
    prompt: 'User peaks in the afternoon (2pm–6pm). Schedule complex/urgent tasks between 2–6pm. Use mornings for preparation and light tasks. Evening for review.',
  },
];

export const agentConfig: Record<AgentType, { label: string; color: string; bg: string; glow: string }> = {
  decomposer: { label: 'Decomposer', color: 'text-violet-300', bg: 'bg-violet-950', glow: 'shadow-violet-500/20' },
  scheduler: { label: 'Scheduler', color: 'text-cyan-300', bg: 'bg-cyan-950', glow: 'shadow-cyan-500/20' },
  monitor: { label: 'Monitor', color: 'text-amber-300', bg: 'bg-amber-950', glow: 'shadow-amber-500/20' },
  reminder: { label: 'Reminder', color: 'text-pink-300', bg: 'bg-pink-950', glow: 'shadow-pink-500/20' },
  planner: { label: 'Planner', color: 'text-emerald-300', bg: 'bg-emerald-950', glow: 'shadow-emerald-500/20' },
};
