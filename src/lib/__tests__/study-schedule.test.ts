import { describe, expect, it } from 'vitest';
import {
  computeSchedule, draftRows, easter, fiLongDate, fiMonth, isoWeekMonday, isSchoolDay, nextSchoolDay,
  publicHolidays, schoolYear, schoolYearsWithoutHolidays, suggestedHolidays, themeCode, unitEnds,
  type ScheduleBreak, type ScheduleRow,
} from '../study-schedule';

const row = (label: string, days: number, extra: Partial<ScheduleRow> = {}): ScheduleRow => ({
  key: label, kind: 'OTHER', projectId: null, unitId: null, theme: '', label, days, note: '', ...extra,
});

describe('Finnish calendar', () => {
  it('knows Easter and the public holidays that move with it', () => {
    expect(easter(2026)).toBe('2026-04-05');
    expect(easter(2027)).toBe('2027-03-28');
    const holidays = publicHolidays(2027);
    expect(holidays.get('2027-03-26')).toBe('Pitkäperjantai');
    expect(holidays.get('2027-03-29')).toBe('2. pääsiäispäivä');
    expect(holidays.get('2027-05-06')).toBe('Helatorstai');
    expect(holidays.get('2027-06-25')).toBe('Juhannusaatto');
  });

  it('a school day is a weekday that is no holiday', () => {
    expect(isSchoolDay('2027-01-05', [])).toBe(true);
    expect(isSchoolDay('2027-01-06', [])).toBe(false); // loppiainen
    expect(isSchoolDay('2027-01-09', [])).toBe(false); // Saturday
    expect(isSchoolDay('2027-01-05', [{ key: 'b', label: 'Loma', start: '2027-01-04', end: '2027-01-05' }])).toBe(false);
    expect(nextSchoolDay('2026-12-05', [])).toBe('2026-12-07'); // Saturday → Monday
  });

  it('ISO weeks and the suggested holidays of a school year', () => {
    expect(isoWeekMonday(2026, 42)).toBe('2026-10-12');
    expect(isoWeekMonday(2027, 9)).toBe('2027-03-01');
    expect(suggestedHolidays(2026).map(b => [b.label, b.start, b.end])).toEqual([
      ['Syysloma', '2026-10-12', '2026-10-18'],
      ['Joululoma', '2026-12-21', '2027-01-03'],
      ['Talviloma', '2027-03-01', '2027-03-07'],
      ['Kesäloma', '2027-06-07', '2027-08-15'],
    ]);
  });

  it('tells the school years of a plan without holidays', () => {
    const holidays: ScheduleBreak[] = [{ key: 'h1', label: 'Joululoma', start: '2026-12-21', end: '2027-01-03' }];
    expect(schoolYearsWithoutHolidays('2026-12-14', '2027-05-01', holidays)).toEqual([]);
    expect(schoolYearsWithoutHolidays('2026-12-14', '2027-09-01', holidays)).toEqual([2027]);
    // The kesäloma ending in August does not count for the next school year.
    const summer: ScheduleBreak = { key: 'h2', label: 'Kesäloma', start: '2027-06-07', end: '2027-08-15' };
    expect(schoolYearsWithoutHolidays('2026-12-14', '2027-12-17', [...holidays, summer])).toEqual([2027]);
    expect(schoolYearsWithoutHolidays('2026-12-14', null, [])).toEqual([2026]);
  });
});

describe('computeSchedule', () => {
  // The rows of the Excel plan of 2026–2027, in school days; the school's holidays and the student's own break.
  const holidays = suggestedHolidays(2026).map((h, i) => ({ ...h, key: `h${i}` }));
  const internship: ScheduleBreak = { key: 'i', label: 'Harjoittelujakso', start: '2027-01-25', end: '2027-01-29' };
  const plan = computeSchedule({
    startDate: '2026-12-14',
    rows: [row('Python tiimityö', 5), row('JS: CanvasAPI', 5), row('Ei kestoa', 0), row('Näyttö', 20)],
    breaks: [internship],
  }, holidays);

  it('gives each row its school days, skipping weekends, holidays and public holidays', () => {
    expect(plan.rows.map(r => [r.start, r.end])).toEqual([
      ['2026-12-14', '2026-12-18'],
      ['2027-01-04', '2027-01-11'], // loppiainen 6.1. is skipped
      [null, null],
      ['2027-01-12', '2027-02-15'], // the internship week is skipped too
    ]);
    expect(plan.end).toBe('2027-02-15');
    expect(plan.totalDays).toBe(30);
  });

  it('shows the holidays and breaks within the plan where they come, the student\'s own marked', () => {
    expect(plan.items.map(i => (i.type === 'row' ? i.scheduled.row.label : `[${i.item.label}${i.personal ? ' (oma)' : ''}]`)))
      .toEqual(['Python tiimityö', '[Joululoma]', 'JS: CanvasAPI', 'Ei kestoa', 'Näyttö', '[Harjoittelujakso (oma)]']);
  });

  it('a start on a holiday moves to the next school day; no rows, no end', () => {
    expect(computeSchedule({ startDate: '2026-12-24', rows: [row('A', 1)], breaks: [] }, holidays).rows[0].start).toBe('2027-01-04');
    const empty = computeSchedule({ startDate: '2026-12-14', rows: [], breaks: [] }, holidays);
    expect(empty.end).toBeNull();
    expect(empty.items).toEqual([]);
  });

  it('tells when each unit is done', () => {
    const schedule = computeSchedule({
      startDate: '2027-01-04',
      rows: [row('A', 3, { unitId: '1' }), row('B', 2, { unitId: '2' }), row('Näyttö', 2, { unitId: '1' })],
      breaks: [],
    });
    expect(Object.fromEntries(unitEnds(schedule))).toEqual({ '1': '2027-01-13', '2': '2027-01-11' }); // loppiainen 6.1.
  });
});

describe('draftRows', () => {
  const units = [
    {
      id: 1, name: 'Ohjelmointi',
      parts: [
        { id: 10, name: 'OHJ1: Ohjelmoinnin perusteet Pythonilla', projects: [
          { id: 100, name: 'Hyväksytty', duration: 5 },
          { id: 101, name: 'Työn alla', duration: 10 },
          { id: 102, name: 'Osaamiset kuitattu', duration: 3, competenceRequirements: [{ id: 7 }] },
        ] },
        { id: 11, name: 'OHJ2: Tiimityöskentely', projects: [
          { id: 103, name: 'Python tiimityö', duration: '7' },
          { id: 101, name: 'Työn alla', duration: 10 },
          { id: 104, name: 'Korjattava', duration: 4 },
          { id: 105, name: 'Kestoton' },
        ] },
      ],
    },
    { id: 2, name: 'Kuitattu osa', parts: [{ id: 20, name: 'X', projects: [{ id: 200, name: 'Ohitetaan', duration: 1 }] }] },
  ];
  const rows = draftRows(
    units,
    new Map([['100', { status: 'ACCEPTED' }], ['101', { status: 'WORKING', daysUsed: 4 }], ['104', { status: 'REJECTED', daysUsed: 9 }]]),
    new Set(['7']),
    new Set(['2']),
  );

  it('takes the projects not done, once, in order, with the days left', () => {
    expect(rows.map(r => [r.label, r.theme, r.days, r.note])).toEqual([
      ['Työn alla', 'OHJ1', 6, 'Työn alla'],
      ['Python tiimityö', 'OHJ2', 7, ''],
      ['Korjattava', 'OHJ2', 1, 'Korjattavana'],
      ['Kestoton', 'OHJ2', 0, ''],
    ]);
    expect(rows.every(r => r.kind === 'PROJECT' && r.unitId === '1')).toBe(true);
  });

  it('puts the unit\'s näyttö after its other projects', () => {
    const demoRows = draftRows([
      { id: 1, name: 'Ohjelmointi', parts: [
        { id: 10, name: 'OHJ1: Perusteet', projects: [{ id: 1, name: 'Eka', duration: 5 }, { id: 9, name: 'Ohjelmoinnin näyttö', duration: 15, type: 'DEMO' }] },
        { id: 11, name: 'OHJ2: Jatko', projects: [{ id: 2, name: 'Toka', duration: 5 }] },
      ] },
      { id: 2, name: 'Verkot', parts: [{ id: 20, name: 'VER1: Verkot', projects: [{ id: 3, name: 'Kolmas', duration: 5 }] }] },
    ], new Map());
    expect(demoRows.map(r => [r.label, r.kind, r.theme])).toEqual([
      ['Eka', 'PROJECT', 'OHJ1'], ['Toka', 'PROJECT', 'OHJ2'], ['Ohjelmoinnin näyttö', 'DEMO', 'OHJ1'], ['Kolmas', 'PROJECT', 'VER1'],
    ]);
  });
});

describe('texts', () => {
  it('theme codes, school years and Finnish dates', () => {
    expect(themeCode('OHJ2: Tiimityöskentely')).toBe('OHJ2');
    expect(themeCode('KYB0 - Kyberturvallisuuden ylläpitäminen')).toBe('KYB0');
    expect(themeCode('TVP 1 V2.0')).toBe('TVP1');
    expect(themeCode('Full Stack Open')).toBe('');
    expect(schoolYear('2026-12-10')).toBe('2026–2027');
    expect(schoolYear('2027-05-10')).toBe('2026–2027');
    expect(fiMonth('2027-02-08')).toBe('helmikuu 2027');
    expect(fiLongDate('2026-01-13')).toBe('13. tammikuuta 2026');
  });
});
