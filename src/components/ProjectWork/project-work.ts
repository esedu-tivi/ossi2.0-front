// The projects the students are doing (Projektit > Työn alla, and a project's Tekijät): late or
// near as on the student's own board (src/lib/project-schedule.ts), grouped by project and, in a
// group work, by team.
import { projectSchedule, type ScheduleState } from '@/lib/project-schedule';
import type { ScheduleBreak } from '@/lib/study-schedule';
import type { ProjectType } from '@/types';

export interface WorkMember { studentId: string; firstName: string | null; lastName: string | null }

export interface Work {
  studentId: string;
  firstName: string | null;
  lastName: string | null;
  groupId: string | null;
  groupName: string | null;
  projectId: string;
  projectName: string | null;
  projectType: ProjectType | null;
  duration: number | null;
  status: string;
  startDate: string | null;
  deadlineDate: string | null;
  returnedAt: string | null;
  team: { id: string; members: WorkMember[] } | null;
}

export const STATUS_LABEL: Record<string, string> = {
  WORKING: 'Työn alla',
  REJECTED: 'Korjattavana',
  RETURNED: 'Odottaa arviointia',
};

export interface WorkTiming {
  /** When it should be ready: the teacher's deadline or the estimate; null without either. */
  target: Date | null;
  isDeadline: boolean;
  daysLeft: number | null;
  /** Late or near only while the student is at it, not when waiting for review. */
  state: ScheduleState;
}

export function workTiming(work: Pick<Work, 'startDate' | 'deadlineDate' | 'duration' | 'status'>, now = new Date(), holidays: ScheduleBreak[] = []): WorkTiming {
  const schedule = projectSchedule(work, now, holidays);
  const open = work.status === 'WORKING' || work.status === 'REJECTED';
  return { target: schedule.target, isDeadline: schedule.isDeadline, daysLeft: schedule.daysLeft, state: open ? schedule.state : 'ok' };
}

export const isLate = (work: Work, now = new Date(), holidays: ScheduleBreak[] = []) => workTiming(work, now, holidays).state === 'late';

/** One row of a project's list: a student, or a group work's team with its members in the list. */
export interface WorkRow {
  key: string;
  /** The students of the list in the row; a team's first is the one shown for the times. */
  works: Work[];
  team: Work['team'];
}

export function workRows(works: Work[]): WorkRow[] {
  const rows: WorkRow[] = [];
  const teams = new Map<string, WorkRow>();
  for (const work of works) {
    if (work.team) {
      const row = teams.get(work.team.id);
      if (row) { row.works.push(work); continue; }
      const created = { key: `t${work.team.id}`, works: [work], team: work.team };
      teams.set(work.team.id, created);
      rows.push(created);
    } else {
      rows.push({ key: `s${work.studentId}`, works: [work], team: null });
    }
  }
  return rows;
}

export interface ProjectWorkGroup {
  projectId: string;
  projectName: string;
  projectType: ProjectType | null;
  works: Work[];
  late: number;
  waiting: number;
}

/** By project: the most late first, then the most students, then by name. */
export function byProject(works: Work[], now = new Date(), holidays: ScheduleBreak[] = []): ProjectWorkGroup[] {
  const groups = new Map<string, ProjectWorkGroup>();
  for (const work of works) {
    const group = groups.get(work.projectId) ?? { projectId: work.projectId, projectName: work.projectName ?? '', projectType: work.projectType, works: [], late: 0, waiting: 0 };
    group.works.push(work);
    if (isLate(work, now, holidays)) group.late++;
    if (work.status === 'RETURNED') group.waiting++;
    groups.set(work.projectId, group);
  }
  return [...groups.values()].sort((a, b) => b.late - a.late || b.works.length - a.works.length || a.projectName.localeCompare(b.projectName, 'fi'));
}

const lower = (text: string) => text.toLocaleLowerCase('fi-FI');

/** Searches the project's and the student's names and the group. */
export function matchesSearch(work: Work, search: string) {
  const words = lower(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = lower([work.projectName, work.firstName, work.lastName, work.groupName].filter(Boolean).join(' '));
  return words.every(word => text.includes(word));
}

export const fullName = (person: { firstName: string | null; lastName: string | null }) => `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim();

/** "3 pv myöhässä", "tänään", "huomenna", "5 pv". */
export function daysText(days: number) {
  if (days < 0) return `${-days} pv myöhässä`;
  if (days === 0) return 'tänään';
  if (days === 1) return 'huomenna';
  return `${days} pv`;
}
