export interface ICSEvent {
  uid: string;
  title: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:MM
  endTime: string;    // HH:MM
  allDay: boolean;
}

function parseICSDate(raw: string): { date: string; time: string; allDay: boolean } {
  // DATE-only: 20260626  →  all-day
  // DATETIME local:  20260626T090000
  // DATETIME UTC:    20260626T090000Z
  const s = raw.split(':').pop()!.trim();   // handles VALUE=DATE: prefix
  if (s.length === 8) {
    const date = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
    return { date, time: '00:00', allDay: true };
  }
  const datePart = s.slice(0, 8);
  const timePart = s.slice(9, 15);          // T090000[Z]
  const d = new Date(
    `${datePart.slice(0,4)}-${datePart.slice(4,6)}-${datePart.slice(6,8)}T` +
    `${timePart.slice(0,2)}:${timePart.slice(2,4)}:${timePart.slice(4,6)}` +
    (s.endsWith('Z') ? 'Z' : '')
  );
  if (isNaN(d.getTime())) {
    return { date: datePart.slice(0,4)+'-'+datePart.slice(4,6)+'-'+datePart.slice(6,8), time: timePart.slice(0,2)+':'+timePart.slice(2,4), allDay: false };
  }
  const pad = (n: number) => String(n).padStart(2,'0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    allDay: false,
  };
}

export function parseICS(text: string): ICSEvent[] {
  // Unfold continuation lines (RFC 5545 §3.1)
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const events: ICSEvent[] = [];
  let inside = false;
  let cur: Partial<ICSEvent & { rawStart?: string; rawEnd?: string }> = {};

  for (const raw of lines) {
    const line = raw.trim();
    if (line === 'BEGIN:VEVENT') { inside = true; cur = {}; continue; }
    if (line === 'END:VEVENT' && inside) {
      inside = false;
      if (cur.rawStart) {
        const { date, time: startTime, allDay } = parseICSDate(cur.rawStart);
        let endTime = startTime;
        if (cur.rawEnd) {
          const { time } = parseICSDate(cur.rawEnd);
          endTime = time;
        }
        events.push({
          uid: cur.uid ?? `${date}-${startTime}`,
          title: cur.title ?? 'Untitled',
          date, startTime, endTime, allDay,
        });
      }
      cur = {};
      continue;
    }
    if (!inside) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).toUpperCase().split(';')[0];
    const val = line.slice(colonIdx + 1);

    if (key === 'SUMMARY')  cur.title   = val.replace(/\\,/g, ',').replace(/\\n/g, ' ').trim();
    if (key === 'UID')      cur.uid     = val.trim();
    if (key === 'DTSTART')  cur.rawStart = line.slice(colonIdx - (line.slice(0,colonIdx).lastIndexOf(';') > -1 ? 0 : 0)); // keep full for timezone
    if (key === 'DTSTART')  cur.rawStart = line;
    if (key === 'DTEND')    cur.rawEnd   = line;
  }

  return events;
}

// ── Export ──────────────────────────────────────────────────────

interface ExportSlot {
  taskTitle: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:MM
  endTime: string;    // HH:MM
}

/** Escape per RFC 5545 §3.3.11 (commas, semicolons, backslashes, newlines). */
function escapeICS(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function toICSStamp(date: string, time: string): string {
  // Local floating time (no Z) so the event lands at the user's wall-clock time.
  const [y, mo, d] = date.split('-');
  const [h, mi] = time.split(':');
  return `${y}${mo}${d}T${h}${mi}00`;
}

/**
 * Build a downloadable .ics calendar from schedule slots. Floating local time,
 * one VEVENT per slot. Importable into Google / Apple / Outlook calendars.
 */
export function buildICS(slots: ExportSlot[], calendarName = 'FlowAI Schedule'): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FlowAI//Agentic Productivity OS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICS(calendarName)}`,
  ];
  slots.forEach((s, i) => {
    lines.push(
      'BEGIN:VEVENT',
      `UID:flowai-${s.date}-${i}-${s.startTime.replace(':', '')}@flowai`,
      `SUMMARY:${escapeICS(s.taskTitle)}`,
      `DTSTART:${toICSStamp(s.date, s.startTime)}`,
      `DTEND:${toICSStamp(s.date, s.endTime || s.startTime)}`,
      'DESCRIPTION:Scheduled by FlowAI',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  // RFC 5545 wants CRLF line endings.
  return lines.join('\r\n');
}

/** Trigger a browser download of an .ics file. Client-only. */
export function downloadICS(slots: ExportSlot[], filename = 'flowai-schedule.ics') {
  if (typeof window === 'undefined') return;
  const blob = new Blob([buildICS(slots)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
