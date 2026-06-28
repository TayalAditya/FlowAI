export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'overdue';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type AgentType = 'decomposer' | 'scheduler' | 'monitor' | 'reminder' | 'planner';

export interface Task {
  id: string;
  goalId?: string;
  userId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string;
  estimatedMinutes?: number;
  scheduledAt?: string;
  completedAt?: string;
  aiGenerated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Goal {
  id: string;
  userId: string;
  title: string;
  description?: string;
  deadline?: string;
  status: TaskStatus;
  tasks: Task[];
  aiGenerated: boolean;
  createdAt: string;
}

export interface ScheduleSlot {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  date: string;
  startTime: string;
  endTime: string;
  aiScheduled: boolean;
}

export interface AgentLog {
  id: string;
  userId: string;
  agent: AgentType;
  action: string;
  detail: string;
  timestamp: string;
  relatedTaskId?: string;
  relatedGoalId?: string;
}

export interface MorningBrief {
  greeting: string;
  focusTasks: string[];
  urgentCount: number;
  suggestion: string;
  motivationalNote: string;
  scheduleSummary: string;
}

export interface User {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}
