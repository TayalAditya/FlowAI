import { getModel, parseModelJSON } from '../gemini';
import { Task, TaskPriority } from '../types';

export interface DecomposeResult {
  tasks: Array<{
    title: string;
    description: string;
    estimatedMinutes: number;
    priority: TaskPriority;
    order: number;
  }>;
  reasoning: string;
}

export async function decomposeGoal(
  goalTitle: string,
  goalDescription: string,
  deadline?: string
): Promise<DecomposeResult> {
  const model = getModel();

  const deadlineInfo = deadline
    ? `The deadline is ${new Date(deadline).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.`
    : 'No specific deadline.';

  const prompt = `You are the Goal Decomposer agent for FlowAI, an agentic productivity system.

A user has set this goal: "${goalTitle}"
${goalDescription ? `Additional context: "${goalDescription}"` : ''}
${deadlineInfo}

Break this goal into 3-7 concrete, actionable subtasks that a college student or young professional can realistically complete.

Rules:
- Each task must be specific and completable in one sitting (15-120 minutes)
- Assign priority based on urgency and importance: urgent > high > medium > low
- Order tasks logically (what must be done first)
- Be practical, not generic

Respond ONLY with valid JSON in this exact schema:
{
  "tasks": [
    {
      "title": "string (max 60 chars, action verb first)",
      "description": "string (1 sentence, what exactly to do)",
      "estimatedMinutes": number (15-120),
      "priority": "urgent" | "high" | "medium" | "low",
      "order": number (1-based)
    }
  ],
  "reasoning": "string (1-2 sentences on how you decomposed this)"
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return parseModelJSON<DecomposeResult>(text);
}
