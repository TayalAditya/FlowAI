import { getModelText } from '../gemini';
import { Task } from '../types';

export interface ReminderResult {
  taskId: string;
  message: string;
  actionHint: string;
  urgency: 'low' | 'medium' | 'high';
}

export async function generateContextReminder(
  task: Pick<Task, 'id' | 'title' | 'description' | 'deadline' | 'priority' | 'estimatedMinutes'>
): Promise<ReminderResult> {
  const model = getModelText();

  const timeLeft = task.deadline
    ? Math.round((new Date(task.deadline).getTime() - Date.now()) / 3600000)
    : null;

  const prompt = `You are the Context Reminder agent for FlowAI. Generate a smart, context-aware reminder.

Task: "${task.title}"
${task.description ? `Details: ${task.description}` : ''}
Priority: ${task.priority}
${timeLeft !== null ? `Time remaining: ${timeLeft} hours` : 'No deadline set'}
Estimated time needed: ${task.estimatedMinutes ?? 30} minutes

Write a reminder that:
1. Reminds why this task matters (not just "time to work")
2. Gives a specific first action to get started (removes friction)
3. Is short — max 2 sentences total

Respond as plain text:
MESSAGE: [reminder message]
ACTION: [specific first step, max 10 words]
URGENCY: low|medium|high`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();

  const lines = text.split('\n').reduce<Record<string, string>>((acc, line) => {
    const idx = line.indexOf(':');
    if (idx !== -1) {
      acc[line.substring(0, idx).trim()] = line.substring(idx + 1).trim();
    }
    return acc;
  }, {});

  return {
    taskId: task.id,
    message: lines['MESSAGE'] || `Time to work on "${task.title}"`,
    actionHint: lines['ACTION'] || 'Open your notes and start.',
    urgency: (lines['URGENCY'] as ReminderResult['urgency']) || 'medium',
  };
}
