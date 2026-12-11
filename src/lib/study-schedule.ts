// A student's etenemissuunnitelma: the projects and other work (e.g. näytöt) one after another,
// each taking its duration in school days. A school day is Monday to Friday, not a Finnish public
// holiday, not in the school's holidays (set by admins: joululoma, kesäloma…) and not in the
// student's own breaks (e.g. internships). Days are "YYYY-MM-DD" strings,
// computed in UTC so that the time zone never moves a day.

export type RowKind = 'PROJECT' | 'DEMO' | 'OTHER';

export interface ScheduleRow {
  key: string;
  kind: RowKind;
  projectId: string | null;
  /** The tutkinnon osa the row belongs to, e.g. a näyttö's. */
  unitId: string | null;
  /** Short theme or unit code, e.g. OHJ2. */
  theme: string;
  label: string;
  /** School days. */
  days: number;
  note: string;
}

export interface ScheduleBreak {
  key: string;
  label: string;
  start: string;
  end: string;
}

export interface ScheduleDraft {
  title: string;
  startDate: string;
  studiesStartDate: string | null;
  rows: ScheduleRow[];
  breaks: ScheduleBreak[];
  notes: string;
}

const DAY = 86_400_000;

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

export const addDays = (day: string, days: number) => toDay(new Date(toDate(day).getTime() + days * DAY));
/** 0 Sunday … 6 Saturday. */
export const weekday = (day: string) => toDate(day).getUTCDay();
/** Calendar days from a to b. */
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

/** Today in Finland. */
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });

/** "18.12.2026" */
export const fiDate = (day: string | null | undefined) => {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  return `${d}.${m}.${y}`;
};

/** "18.12." */
export const fiShortDate = (day: string) => {
  const [, m, d] = day.split('-').map(Number);
  return `${d}.${m}.`;
};

const MONTHS = ['tammikuu', 'helmikuu', 'maaliskuu', 'huhtikuu', 'toukokuu', 'kesäkuu', 'heinäkuu', 'elokuu', 'syyskuu', 'lokakuu', 'marraskuu', 'joulukuu'];
/** "toukokuu 2027" */
export const fiMonth = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
/** "13. tammikuuta 2026" */
export const fiLongDate = (day: string) => `${Number(day.slice(8, 10))}. ${MONTHS[Number(day.slice(5, 7)) - 1]}ta ${day.slice(0, 4)}`;

/** Easter Sunday (the anonymous Gregorian algorithm). */
export function easter(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const holidayCache = new Map<number, Map<string, string>>();

/** The Finnish public holidays of a year that fall on weekdays or weekends alike. */
export function publicHolidays(year: number): Map<string, string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const e = easter(year);
  // Juhannusaatto: the Friday between 19 and 25 June.
  let midsummerEve = `${year}-06-19`;
  while (weekday(midsummerEve) !== 5) midsummerEve = addDays(midsummerEve, 1);
  const holidays = new Map<string, string>([
    [`${year}-01-01`, 'Uudenvuodenpäivä'],
    [`${year}-01-06`, 'Loppiainen'],
    [addDays(e, -2), 'Pitkäperjantai'],
    [addDays(e, 1), '2. pääsiäispäivä'],
    [`${year}-05-01`, 'Vappu'],
    [addDays(e, 39), 'Helatorstai'],
    [midsummerEve, 'Juhannusaatto'],
    [`${year}-12-06`, 'Itsenäisyyspäivä'],
    [`${year}-12-24`, 'Jouluaatto'],
    [`${year}-12-25`, 'Joulupäivä'],
    [`${year}-12-26`, 'Tapaninpäivä'],
  ]);
  holidayCache.set(year, holidays);
  return holidays;
}

const inBreak = (day: string, breaks: ScheduleBreak[]) => breaks.some(b => b.start <= day && day <= b.end);

export const isSchoolDay = (day: string, breaks: ScheduleBreak[]) =>
  weekday(day) !== 0 && weekday(day) !== 6 && !publicHolidays(Number(day.slice(0, 4))).has(day) && !inBreak(day, breaks);

// No plan goes on for more than ten years; this stops a loop when every day is a holiday.
const MAX_STEPS = 3660;

/** The first school day on or after the day. */
export function nextSchoolDay(day: string, breaks: ScheduleBreak[]): string {
  let current = day;
  for (let i = 0; i < MAX_STEPS && !isSchoolDay(current, breaks); i++) current = addDays(current, 1);
  return current;
}

/** Monday of an ISO week. */
export function isoWeekMonday(year: number, week: number): string {
  const jan4 = `${year}-01-04`;
  return addDays(jan4, -((weekday(jan4) + 6) % 7) + (week - 1) * 7);
}

let keyCounter = 0;
/** A key for a new row or holiday. */
export const newKey = (prefix = 'k') => `${prefix}${Date.now().toString(36)}${(keyCounter++).toString(36)}`;

/** A row added by hand: a näyttö takes 20 school days (four weeks) to start with, other work 5. */
export const newRow = (kind: RowKind, unitId: string | null = null, theme = ''): ScheduleRow => ({
  key: newKey('r'), kind, projectId: null, unitId, theme, label: kind === 'DEMO' ? 'Näyttö' : '', days: kind === 'DEMO' ? 20 : 5, note: '',
});

/** The school year a day belongs to, by the year it begins: a school year begins in August. */
export const schoolYearOf = (day: string) => (Number(day.slice(5, 7)) >= 8 ? Number(day.slice(0, 4)) : Number(day.slice(0, 4)) - 1);

/**
 * The usual holidays of the school year beginning in August of `year`, as suggestions for the
 * admins' list of holidays: syysloma week 42, joululoma from the Monday of the week of 22 December
 * to the Sunday after New Year, talviloma week 9, kesäloma weeks 23–32.
 */
export function suggestedHolidays(year: number): Omit<ScheduleBreak, 'key'>[] {
  const autumn = isoWeekMonday(year, 42);
  const dec22 = `${year}-12-22`;
  const christmasStart = weekday(dec22) === 6 || weekday(dec22) === 0 ? dec22 : addDays(dec22, -((weekday(dec22) + 6) % 7));
  let christmasEnd = `${year + 1}-01-01`;
  while (weekday(christmasEnd) !== 0) christmasEnd = addDays(christmasEnd, 1);
  const winter = isoWeekMonday(year + 1, 9);
  return [
    { label: 'Syysloma', start: autumn, end: addDays(autumn, 6) },
    { label: 'Joululoma', start: christmasStart, end: christmasEnd },
    { label: 'Talviloma', start: winter, end: addDays(winter, 6) },
    { label: 'Kesäloma', start: isoWeekMonday(year + 1, 23), end: addDays(isoWeekMonday(year + 1, 32), 6) },
  ];
}

/** The school years from the plan's start to its end for which no holidays have been set. */
export function schoolYearsWithoutHolidays(startDate: string, end: string | null, holidays: ScheduleBreak[]): number[] {
  const missing: number[] = [];
  for (let year = schoolYearOf(startDate); year <= schoolYearOf(end ?? startDate); year++) {
    // A holiday belongs to the school year it begins in: a kesäloma ending in August is the previous year's.
    if (!holidays.some(h => schoolYearOf(h.start) === year)) missing.push(year);
  }
  return missing;
}

export interface ScheduledRow {
  row: ScheduleRow;
  /** First and last school day; null for a row without a duration. */
  start: string | null;
  end: string | null;
}

export type ScheduleItem =
  | { type: 'row'; index: number; scheduled: ScheduledRow }
  | { type: 'break'; item: ScheduleBreak; /** The student's own break, not the school's holiday. */ personal: boolean };

export interface ComputedSchedule {
  rows: ScheduledRow[];
  /** The rows, and the holidays and breaks that fall within the plan where they come. */
  items: ScheduleItem[];
  /** The last school day of the plan; null without rows with a duration. */
  end: string | null;
  totalDays: number;
}

/** The plan's dates; `holidays` are the school's (set by admins), `draft.breaks` the student's own. */
export function computeSchedule(draft: Pick<ScheduleDraft, 'startDate' | 'rows' | 'breaks'>, holidays: ScheduleBreak[] = []): ComputedSchedule {
  const personal = new Set(draft.breaks);
  const breaks = [...holidays, ...draft.breaks].filter(b => b.start <= b.end).sort((a, b) => a.start.localeCompare(b.start));
  let cursor = nextSchoolDay(draft.startDate, breaks);
  let end: string | null = null;
  let totalDays = 0;

  const rows = draft.rows.map((row): ScheduledRow => {
    const days = Math.max(0, Math.floor(Number(row.days) || 0));
    if (days === 0) return { row, start: null, end: null };
    const start = cursor;
    let last = start;
    for (let count = 1; count < days; count++) last = nextSchoolDay(addDays(last, 1), breaks);
    cursor = nextSchoolDay(addDays(last, 1), breaks);
    end = last;
    totalDays += days;
    return { row, start, end: last };
  });

  // A holiday comes before the first row that starts after it begins; only those within the plan.
  const items: ScheduleItem[] = [];
  const shown = end ? breaks.filter(b => b.end >= draft.startDate && b.start <= end!) : [];
  let next = 0;
  rows.forEach((scheduled, index) => {
    while (next < shown.length && scheduled.start && shown[next].start < scheduled.start) {
      const item = shown[next++];
      items.push({ type: 'break', item, personal: personal.has(item) });
    }
    items.push({ type: 'row', index, scheduled });
  });
  while (next < shown.length) {
    const item = shown[next++];
    items.push({ type: 'break', item, personal: personal.has(item) });
  }

  return { rows, items, end, totalDays };
}

/** "OHJ2" from "OHJ2: Tiimityöskentely", "KYB0" from "KYB0 - Kyberturvallisuuden…", "TVP 1" → "TVP1". */
export function themeCode(name: string | null | undefined): string {
  const match = (name ?? '').trim().match(/^([A-ZÅÄÖ]{2,6})\s?(\d{1,2})?(?=[\s:.\-–]|$)/);
  return match ? `${match[1]}${match[2] ?? ''}` : '';
}

/** "2026–2027" of the day: a school year begins in August. */
export function schoolYear(day: string) {
  const first = schoolYearOf(day);
  return `${first}–${first + 1}`;
}

export type ProjectStatus = 'WORKING' | 'RETURNED' | 'ACCEPTED' | 'REJECTED';

export interface DraftUnit {
  id: number | string;
  name: string;
  parts: {
    id: number | string;
    name: string;
    projects: {
      id: number | string;
      name: string;
      duration?: number | string | null;
      type?: string | null;
      competenceRequirements?: { id: number | string }[] | null;
    }[];
  }[];
}

export interface DraftProgress {
  status?: ProjectStatus;
  /** School days the student has already worked on a project in progress. */
  daysUsed?: number;
}

/**
 * The rows of a new plan: the projects of the student's units in the order of the units, teemat
 * and projects, without those done (accepted or waiting for review), those whose osaamiset are
 * all acknowledged and the units acknowledged whole. A project in progress takes the days left.
 */
export function draftRows(
  units: DraftUnit[],
  progress: Map<string, DraftProgress>,
  acknowledged: Set<string> = new Set(),
  completedUnitIds: Set<string> = new Set(),
): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  const seen = new Set<string>();
  for (const unit of units) {
    if (completedUnitIds.has(String(unit.id))) continue;
    // The unit's näyttö comes last, after its other projects.
    const demos: ScheduleRow[] = [];
    for (const part of unit.parts) {
      for (const project of part.projects) {
        const id = String(project.id);
        if (seen.has(id)) continue;
        seen.add(id);
        const { status, daysUsed = 0 } = progress.get(id) ?? {};
        if (status === 'ACCEPTED' || status === 'RETURNED') continue;
        const competences = project.competenceRequirements ?? [];
        if (!status && competences.length > 0 && competences.every(c => acknowledged.has(String(c.id)))) continue;
        const duration = Math.max(0, Math.round(Number(project.duration) || 0));
        const inProgress = status === 'WORKING' || status === 'REJECTED';
        (project.type === 'DEMO' ? demos : rows).push({
          key: `p${id}`,
          kind: project.type === 'DEMO' ? 'DEMO' : 'PROJECT',
          projectId: id,
          unitId: String(unit.id),
          theme: themeCode(part.name) || themeCode(unit.name),
          label: project.name,
          days: inProgress && duration > 0 ? Math.max(1, duration - daysUsed) : duration,
          note: status === 'REJECTED' ? 'Korjattavana' : status === 'WORKING' ? 'Työn alla' : '',
        });
      }
    }
    rows.push(...demos);
  }
  return rows;
}

/** The last school day of each unit's rows: when the unit is planned to be done. */
export function unitEnds(schedule: ComputedSchedule): Map<string, string> {
  const ends = new Map<string, string>();
  for (const { row, end } of schedule.rows) {
    if (!row.unitId || !end) continue;
    const current = ends.get(row.unitId);
    if (!current || end > current) ends.set(row.unitId, end);
  }
  return ends;
}
