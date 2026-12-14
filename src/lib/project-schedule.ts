// A student's project in time: how many school days of its estimated duration have gone, and
// when it should be ready. A teacher's deadline wins; otherwise the target is the estimated
// duration in school days from the start. A school day is as in the etenemissuunnitelma
// (src/lib/study-schedule.ts): Monday to Friday, not a public holiday and not in the school's
// holidays (Ylläpito > Lomat, useSchoolHolidays).

import { isSchoolDay as isSchoolDayKey, type ScheduleBreak } from '@/lib/study-schedule';
import { startOfDay } from '@/lib/worktime';

const DAY = 86_400_000;
// No project goes on for more than ten years; this stops a loop when every day is a holiday.
const MAX_DAYS = 3660;

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const isSchoolDay = (date: Date, holidays: ScheduleBreak[]) => isSchoolDayKey(dayKey(date), holidays);

/** The day `days` school days after the start day; the start day is the first if a school day. */
export function addSchoolDays(start: Date, days: number, holidays: ScheduleBreak[] = []): Date {
  const date = startOfDay(start);
  let counted = isSchoolDay(date, holidays) ? 1 : 0;
  for (let i = 0; counted < days && i < MAX_DAYS; i++) {
    date.setDate(date.getDate() + 1);
    if (isSchoolDay(date, holidays)) counted++;
  }
  return date;
}

/** School days from the start day to today, both included. */
export function schoolDaysSince(start: Date, now = new Date(), holidays: ScheduleBreak[] = []): number {
  let count = 0;
  for (let date = startOfDay(start), i = 0; date <= startOfDay(now) && i < MAX_DAYS; date.setDate(date.getDate() + 1), i++) {
    if (isSchoolDay(date, holidays)) count++;
  }
  return count;
}

export type ScheduleState = 'ok' | 'soon' | 'late';

export interface ProjectSchedule {
  /** School days gone, and the estimated duration in school days (0 when not estimated). */
  daysUsed: number;
  duration: number;
  /** When the project should be ready: the deadline, or the estimate; null without either. */
  target: Date | null;
  isDeadline: boolean;
  /** Calendar days to the target: 0 today, negative when late. */
  daysLeft: number | null;
  state: ScheduleState;
}

export function projectSchedule(
  project: { startDate?: string | Date | null; deadlineDate?: string | Date | null; duration?: number | string | null },
  now = new Date(),
  holidays: ScheduleBreak[] = [],
): ProjectSchedule {
  const duration = Number(project.duration) > 0 ? Number(project.duration) : 0;
  const start = project.startDate ? new Date(project.startDate) : null;
  const deadline = project.deadlineDate ? startOfDay(new Date(project.deadlineDate)) : null;
  const target = deadline ?? (start && duration > 0 ? addSchoolDays(start, duration, holidays) : null);
  const daysLeft = target ? Math.round((target.getTime() - startOfDay(now).getTime()) / DAY) : null;
  return {
    daysUsed: start ? schoolDaysSince(start, now, holidays) : 0,
    duration,
    target,
    isDeadline: deadline !== null,
    daysLeft,
    state: daysLeft === null ? 'ok' : daysLeft < 0 ? 'late' : daysLeft <= 2 ? 'soon' : 'ok',
  };
}

/** "pe 5.12." */
export const shortDate = (date: Date | string) =>
  new Date(date).toLocaleDateString('fi-FI', { weekday: 'short', day: 'numeric', month: 'numeric' });

/** Minutes logged in worktime entries. */
export const loggedMinutes = (entries: { startDate: string; endDate: string }[] | null | undefined) =>
  (entries ?? []).reduce((sum, entry) => sum + Math.max(0, Math.round((new Date(entry.endDate).getTime() - new Date(entry.startDate).getTime()) / 60_000)), 0);
