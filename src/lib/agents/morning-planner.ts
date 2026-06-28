import { getModelText } from '../gemini';
import { currentHourIST, nowISTLabel } from '../utils';
import { Task, ScheduleSlot } from '../types';
import { MorningBrief } from '../types';

export async function generateMorningBrief(
  userName: string,
  tasks: Pick<Task, 'id' | 'title' | 'status' | 'priority' | 'deadline'>[],
  todaySlots: ScheduleSlot[]
): Promise<MorningBrief> {
  const model = getModelText();

  const hour = currentHourIST();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const partOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const urgentTasks = pendingTasks.filter((t) => t.priority === 'urgent');
  const todaySchedule = todaySlots.map((s) => `${s.startTime} - ${s.endTime}: ${s.taskTitle}`).join('\n') || 'Nothing scheduled yet';

  const taskSummary = pendingTasks
    .slice(0, 5)
    .map((t) => `"${t.title}" (${t.priority}, deadline: ${t.deadline ?? 'none'})`)
    .join(', ');

  const prompt = `You are the Planner agent for FlowAI — an AI productivity system used by college students and young professionals.

Generate a personalized daily brief for ${userName}.

Current time: ${nowISTLabel()}. It is currently the ${partOfDay} (IST).
IMPORTANT: Your greeting MUST match the time of day — say "Good ${partOfDay}", never the wrong part of day.

Context:
- Total pending tasks: ${pendingTasks.length}
- Urgent tasks: ${urgentTasks.length}
- Top tasks: ${taskSummary || 'none yet'}
- Today's schedule: ${todaySchedule}

Write a warm, focused, motivating brief. Be specific — reference actual tasks. Keep it human, not robotic. Frame suggestions for the rest of the ${partOfDay} (don't tell them to start their morning if it's already evening).

Respond as plain text with this exact format:
GREETING: [one warm sentence addressing ${userName} by name, using "Good ${partOfDay}"]
FOCUS: [task 1]|[task 2]|[task 3]
URGENT_COUNT: [number]
SUGGESTION: [one specific actionable suggestion referencing an actual task]
MOTIVATION: [one short punchy motivational line, max 15 words]
SCHEDULE_SUMMARY: [one sentence describing today's schedule]`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();

  const lines = text.split('\n').reduce<Record<string, string>>((acc, line) => {
    const idx = line.indexOf(':');
    if (idx !== -1) {
      const key = line.substring(0, idx).trim();
      const val = line.substring(idx + 1).trim();
      acc[key] = val;
    }
    return acc;
  }, {});

  return {
    greeting: lines['GREETING'] || `${greeting}, ${userName}!`,
    focusTasks: (lines['FOCUS'] || '').split('|').filter(Boolean),
    urgentCount: parseInt(lines['URGENT_COUNT'] || '0', 10),
    suggestion: lines['SUGGESTION'] || 'Start with your highest priority task.',
    motivationalNote: lines['MOTIVATION'] || 'You got this.',
    scheduleSummary: lines['SCHEDULE_SUMMARY'] || 'No schedule set yet — let AI plan your day.',
  };
}
