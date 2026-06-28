import { getModel, parseModelJSON } from '../gemini';
import { nowISTLabel } from '../utils';
import { TaskPriority } from '../types';

export interface BrainDumpResult {
  tasks: Array<{
    title: string;
    description: string;
    estimatedMinutes: number;
    priority: TaskPriority;
    deadline?: string; // YYYY-MM-DD, only if the dump implies one
  }>;
  summary: string;
}

/**
 * Brain Dump agent — the inverse of a calendar.
 * A user types a messy, unstructured stream of everything on their mind
 * ("gotta finish the DBMS assignment by tomorrow, call mom, prep for the
 * Cisco OA sometime this week, buy groceries...") and the agent extracts
 * clean, prioritized, time-estimated tasks with inferred deadlines.
 */
export async function brainDump(rawText: string): Promise<BrainDumpResult> {
  const model = getModel();
  const now = nowISTLabel();

  const prompt = `You are the Brain Dump agent for FlowAI — an AI productivity system for college students and young professionals.

Current time: ${now}. All relative dates ("tomorrow", "this week", "by Friday") are relative to this IST time.

The user has written an unstructured brain dump of everything on their mind. Extract every distinct, actionable task from it.

Brain dump:
"""
${rawText}
"""

Rules:
- Extract one task per distinct thing to do. Merge duplicates. Ignore non-actionable venting.
- Infer a realistic time estimate (15-180 min) for each.
- Infer priority from urgency/importance cues: urgent > high > medium > low. Words like "asap", "today", "deadline", "due tomorrow" → urgent/high.
- If the text implies a deadline (e.g. "by tomorrow", "Friday", "this week"), resolve it to an absolute YYYY-MM-DD date relative to the current time above. Omit deadline if none is implied — do NOT invent deadlines.
- Title: action verb first, max 60 chars. Be specific.
- If the dump is empty or has nothing actionable, return an empty tasks array.

Respond ONLY with valid JSON:
{
  "tasks": [
    {
      "title": "string",
      "description": "string (1 sentence, optional context)",
      "estimatedMinutes": number,
      "priority": "urgent" | "high" | "medium" | "low",
      "deadline": "YYYY-MM-DD (omit if none implied)"
    }
  ],
  "summary": "string (1 sentence: how many tasks found and the overall theme)"
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  return parseModelJSON<BrainDumpResult>(text);
}
