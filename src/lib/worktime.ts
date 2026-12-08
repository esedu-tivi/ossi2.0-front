// Helpers for logging worktime in the browser's own time.

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of a date, for a date input. */
export const dateInputValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "HH:mm" of a date, for a time input. */
export const timeInputValue = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Midnight at the start of the day. */
export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Midnight at the start of the week (Monday). */
export const startOfWeek = (date: Date) => {
  const day = startOfDay(date);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
};

export const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** 90 → "1 h 30 min", 45 → "45 min", 120 → "2 h". */
export const formatMinutes = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

/** Midnight at the start of the month. */
export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

export interface SummaryEntry {
  durationMinutes: number;
  project: { id: string | number; name: string | null } | null;
  /** A workday of an internship (työpäiväkirja). */
  internship?: { id: string | number; workplaceName: string | null } | null;
}

/** What an entry is for: the project, the internship, or general study time. */
export const entryTargetName = (entry: Pick<SummaryEntry, 'project' | 'internship'>) =>
  entry.project ? entry.project.name ?? 'Nimetön projekti'
    : entry.internship ? `Harjoittelu${entry.internship.workplaceName ? `: ${entry.internship.workplaceName}` : ''}`
      : 'Yleinen opiskelu';

/** The key of what an entry is for, as in worktimeSummary. */
export const entryTargetKey = (entry: Pick<SummaryEntry, 'project' | 'internship'>) =>
  entry.project ? String(entry.project.id) : entry.internship ? `internship:${entry.internship.id}` : 'general';

/** Minutes per project, per internship (key "internship:<id>") and for general study time (key "general"), the largest first. */
export function worktimeSummary(entries: SummaryEntry[]) {
  const rows = new Map<string, { key: string; name: string; minutes: number }>();
  for (const entry of entries) {
    const key = entryTargetKey(entry);
    const name = entryTargetName(entry);
    const row = rows.get(key) ?? { key, name, minutes: 0 };
    row.minutes += entry.durationMinutes;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name, 'fi'));
}

/** How long ago a day was, in calendar days: "tänään", "eilen", "3 päivää sitten". */
export const daysAgo = (date: Date, now = new Date()) => {
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
  return new Intl.RelativeTimeFormat('fi', { numeric: 'auto' }).format(-days, 'day');
};

/** An internship going on without workdays written (worktimeReminders.internships). */
export interface InternshipReminder {
  internshipId: string;
  workplaceName: string | null;
  lastEntryAt: string | null;
  weekdaysWithoutWorktime: number;
}

export const internshipReminderText = (reminder: InternshipReminder) => {
  const where = reminder.workplaceName ? `Harjoittelujaksoon (${reminder.workplaceName})` : 'Harjoittelujaksoon';
  const days = reminder.weekdaysWithoutWorktime;
  return `${where} ei ole kirjattu työpäiviä ${days} arkipäivään.`;
};
