import { getModel, parseModelJSON } from '../gemini';
import { nowISTLabel } from '../utils';
import { Task } from '../types';

export interface MonitorResult {
  overdueTaskIds: string[];
  atRiskTaskIds: string[];
  completedOnTimeIds: string[];
  rescheduleRecommendations: Array<{
    taskId: string;
    taskTitle: string;
    newSuggestedDate: string;
    newSuggestedTime: string;
    reason: string;
  }>;
  insights: string;
}

export async function monitorProgress(
  tasks: Pick<Task, 'id' | 'title' | 'status' | 'deadline' | 'scheduledAt' | 'priority'>[],
): Promise<MonitorResult> {
  const model = getModel();
  const now = nowISTLabel();

  const taskList = tasks
    .map((t) => `ID: ${t.id} | "${t.title}" | status: ${t.status} | priority: ${t.priority} | deadline: ${t.deadline ?? 'none'} | scheduled: ${t.scheduledAt ?? 'none'}`)
    .join('\n');

  const prompt = `You are the Progress Monitor agent for FlowAI. Current time: ${now}

Analyze these tasks and identify issues:
${taskList}

Rules:
- Overdue: status is not "completed" and deadline/scheduledAt is in the past
- At risk: deadline within 24 hours, status not completed
- Provide reschedule recommendations for overdue + at-risk tasks
- Suggest next available time (today or tomorrow, 8 AM - 10 PM)

Respond ONLY with valid JSON:
{
  "overdueTaskIds": ["id1", ...],
  "atRiskTaskIds": ["id2", ...],
  "completedOnTimeIds": ["id3", ...],
  "rescheduleRecommendations": [
    {
      "taskId": "string",
      "taskTitle": "string",
      "newSuggestedDate": "YYYY-MM-DD",
      "newSuggestedTime": "HH:MM",
      "reason": "string"
    }
  ],
  "insights": "string (2-3 sentence summary of overall progress health)"
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return parseModelJSON<MonitorResult>(text);
}
