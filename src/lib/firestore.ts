import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { Goal, Task, ScheduleSlot, AgentLog } from './types';

// ── Goals ──────────────────────────────────────────

export async function createGoal(userId: string, data: Omit<Goal, 'id' | 'userId' | 'tasks' | 'createdAt'>) {
  const ref = await addDoc(collection(db, 'users', userId, 'goals'), {
    ...data,
    userId,
    tasks: [],
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export function listenGoals(userId: string, cb: (goals: Goal[]) => void) {
  const q = query(
    collection(db, 'users', userId, 'goals'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Goal)));
  });
}

// ── Tasks ──────────────────────────────────────────

export async function createTask(userId: string, data: Omit<Task, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) {
  const ref = await addDoc(collection(db, 'users', userId, 'tasks'), {
    ...data,
    userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateTask(userId: string, taskId: string, data: Partial<Task>) {
  await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTask(userId: string, taskId: string) {
  await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
}

export function listenTasks(userId: string, cb: (tasks: Task[]) => void) {
  const q = query(
    collection(db, 'users', userId, 'tasks'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task)));
  });
}

// ── Schedule ───────────────────────────────────────

export async function createScheduleSlot(userId: string, data: Omit<ScheduleSlot, 'id' | 'userId'>) {
  const ref = await addDoc(collection(db, 'users', userId, 'schedule'), {
    ...data,
    userId,
  });
  return ref.id;
}

export function listenTodaySchedule(userId: string, date: string, cb: (slots: ScheduleSlot[]) => void) {
  const q = query(
    collection(db, 'users', userId, 'schedule'),
    where('date', '==', date),
    orderBy('startTime')
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ScheduleSlot)));
  });
}

export async function deleteScheduleSlot(userId: string, slotId: string) {
  await deleteDoc(doc(db, 'users', userId, 'schedule', slotId));
}

/** Delete every schedule slot on a given date (used by "Clear day"). */
export async function clearScheduleForDate(userId: string, date: string) {
  const snap = await getDocs(
    query(collection(db, 'users', userId, 'schedule'), where('date', '==', date))
  );
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  return snap.size;
}

/** Delete all schedule slots tied to a specific task (call when a task is deleted). */
export async function deleteSlotsForTask(userId: string, taskId: string) {
  if (!taskId) return 0;
  const snap = await getDocs(
    query(collection(db, 'users', userId, 'schedule'), where('taskId', '==', taskId))
  );
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  return snap.size;
}

// ── Agent Logs ─────────────────────────────────────

export async function logAgentAction(userId: string, data: Omit<AgentLog, 'id' | 'userId'>) {
  await addDoc(collection(db, 'users', userId, 'agent-logs'), {
    ...data,
    userId,
    timestamp: serverTimestamp(),
  });
}

export function listenAgentLogs(userId: string, cb: (logs: AgentLog[]) => void) {
  const q = query(
    collection(db, 'users', userId, 'agent-logs'),
    orderBy('timestamp', 'desc')
  );
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => {
      const data = d.data();
      // serverTimestamp() returns a Firestore Timestamp object once resolved,
      // but is null on a pending local write — fall back to "now" so the UI
      // never shows a NaN/blank time for a just-written log.
      if (data.timestamp && typeof data.timestamp !== 'string') {
        data.timestamp = (data.timestamp as Timestamp).toDate().toISOString();
      } else if (!data.timestamp) {
        data.timestamp = new Date().toISOString();
      }
      return { id: d.id, ...data } as AgentLog;
    }));
  });
}
