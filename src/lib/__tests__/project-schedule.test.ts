import { describe, it, expect } from 'vitest';
import { addSchoolDays, loggedMinutes, projectSchedule, schoolDaysSince } from '../project-schedule';

// Monday 1.12.2025 … Friday 5.12., Monday 8.12.
const day = (d: number, h = 10) => new Date(2025, 11, d, h);

describe('project schedule', () => {
  it('counts school days, skipping the weekend', () => {
    expect(addSchoolDays(day(1), 5)).toEqual(new Date(2025, 11, 5));
    expect(addSchoolDays(day(4), 3)).toEqual(new Date(2025, 11, 8));
    expect(schoolDaysSince(day(4), day(8))).toBe(3);
  });

  it('skips public holidays and the school\'s holidays', () => {
    // Mon 22.12.2025: 24.–26.12. are public holidays, so 22, 23, 29, 30 and 31.12.
    expect(addSchoolDays(new Date(2025, 11, 22), 5)).toEqual(new Date(2025, 11, 31));
    const holidays = [{ key: 'h1', label: 'Lomaviikko', start: '2025-12-08', end: '2025-12-09' }];
    expect(addSchoolDays(day(4), 3, holidays)).toEqual(new Date(2025, 11, 10));
    expect(schoolDaysSince(day(4), day(10), holidays)).toBe(3);
    const schedule = projectSchedule({ startDate: day(4), duration: 3 }, day(10), holidays);
    expect(schedule).toMatchObject({ daysUsed: 3, daysLeft: 0, state: 'soon' });
  });

  it('targets the estimated duration from the start', () => {
    const schedule = projectSchedule({ startDate: day(1), duration: 5 }, day(3));
    expect(schedule).toMatchObject({ daysUsed: 3, duration: 5, isDeadline: false, daysLeft: 2, state: 'soon' });
    expect(schedule.target).toEqual(new Date(2025, 11, 5));
  });

  it('prefers a teacher\'s deadline, and is late after it', () => {
    const schedule = projectSchedule({ startDate: day(1), duration: 10, deadlineDate: day(3) }, day(5));
    expect(schedule).toMatchObject({ isDeadline: true, daysLeft: -2, state: 'late' });
  });

  it('has no target without a duration or a deadline', () => {
    expect(projectSchedule({ startDate: day(1), duration: 0 }, day(3))).toMatchObject({ target: null, daysLeft: null, state: 'ok' });
  });

  it('sums the logged worktime', () => {
    expect(loggedMinutes([
      { startDate: day(1, 8).toISOString(), endDate: day(1, 10).toISOString() },
      { startDate: day(2, 9).toISOString(), endDate: new Date(2025, 11, 2, 9, 30).toISOString() },
    ])).toBe(150);
  });
});
