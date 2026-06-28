import { getModel, parseModelJSON } from '../gemini';
import { todayIST, currentHourIST } from '../utils';
import { Task } from '../types';

export interface ScheduleResult {
  slots: Array<{
    taskId: string;
    taskTitle: string;
    date: string;
    startTime: string;
    endTime: string;
    reasoning: string;
  }>;
  summary: string;
}

export async function scheduleTasks(
  tasks: Pick<Task, 'id' | 'title' | 'priority' | 'estimatedMinutes' | 'deadline'>[],
  existingSlots: Array<{ date: string; startTime: string; endTime: string }> = [],
  userContext?: string,
  energyProfile?: string,
): Promise<ScheduleResult> {
  const model = getModel();

  const todayStr = todayIST();
  const currentHour = currentHourIST();

  const taskList = tasks
    .map((t) => `- ID: ${t.id} | "${t.title}" | ${t.priority} priority | ${t.estimatedMinutes ?? 30} min | deadline: ${t.deadline ?? 'none'}`)
    .join('\n');

  const blockedSlots = existingSlots
    .map((s) => `${s.date} from ${s.startTime} to ${s.endTime}`)
    .join('\n') || 'None';

  const energyRule = energyProfile
    ? `User energy profile: ${energyProfile}. Schedule cognitively demanding tasks during peak energy hours and lighter tasks during low-energy hours.`
    : '';

  const prompt = `You are the Smart Scheduler agent for FlowAI.

Today is ${todayStr}. Current time (IST): ${currentHour}:00.
All times are India Standard Time (IST, UTC+5:30). Use IST for all scheduling.
${userContext ? `User context: ${userContext}` : ''}
${energyRule}

Tasks to schedule:
${taskList}

Already blocked time slots:
${blockedSlots}

Schedule these tasks optimally. Rules:
- Working hours: 8 AM to 10 PM IST
- Don't schedule in the past (current IST time: ${currentHour}:00, today: ${todayStr})
- Schedule urgent/high tasks first
- ${energyProfile ? 'Match task difficulty to energy level as per the energy profile' : 'Schedule harder tasks earlier when focus is higher'}
- Add 15-min buffer between sessions
- Spread across next 3 days if needed
- Prioritize tasks with nearer deadlines

Respond ONLY with valid JSON:
{
  "slots": [
    {
      "taskId": "string",
      "taskTitle": "string",
      "date": "YYYY-MM-DD",
      "startTime": "HH:MM",
      "endTime": "HH:MM",
      "reasoning": "string (why this slot)"
    }
  ],
  "summary": "string (1 sentence overview of the schedule)"
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return parseModelJSON<ScheduleResult>(text);
}
