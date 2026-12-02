import { describe, expect, it } from 'vitest';
import { daysAgo, dateInputValue, formatMinutes, startOfWeek, timeInputValue, worktimeSummary } from '../worktime';

describe('worktime helpers', () => {
  it('formats minutes as hours and minutes', () => {
    expect(formatMinutes(0)).toBe('0 min');
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(90)).toBe('1 h 30 min');
    expect(formatMinutes(605)).toBe('10 h 5 min');
  });

  it('gives the Monday of the week', () => {
    expect(dateInputValue(startOfWeek(new Date(2026, 11, 2, 15)))).toBe('2026-11-30'); // Wed
    expect(dateInputValue(startOfWeek(new Date(2026, 10, 30, 8)))).toBe('2026-11-30'); // Mon
    expect(dateInputValue(startOfWeek(new Date(2026, 11, 6, 23)))).toBe('2026-11-30'); // Sun
  });

  it('gives values for date and time inputs', () => {
    const date = new Date(2026, 0, 5, 7, 3);
    expect(dateInputValue(date)).toBe('2026-01-05');
    expect(timeInputValue(date)).toBe('07:03');
  });
});

describe('worktimeSummary', () => {
  it('sums the minutes per project and for general study time, the largest first', () => {
    const project = (id: number, name: string) => ({ id, name });
    expect(worktimeSummary([
      { durationMinutes: 60, project: project(1, 'A') },
      { durationMinutes: 30, project: null },
      { durationMinutes: 90, project: project(2, 'B') },
      { durationMinutes: 45, project: project(1, 'A') },
      { durationMinutes: 15, project: null },
    ])).toEqual([
      { key: '1', name: 'A', minutes: 105 },
      { key: '2', name: 'B', minutes: 90 },
      { key: 'general', name: 'Yleinen opiskelu', minutes: 45 },
    ]);
  });
});

describe('daysAgo', () => {
  it('tells how many calendar days ago a day was', () => {
    const now = new Date(2026, 11, 3, 9, 0);
    expect(daysAgo(new Date(2026, 11, 3, 8, 0), now)).toBe('tänään');
    expect(daysAgo(new Date(2026, 11, 2, 23, 0), now)).toBe('eilen');
    expect(daysAgo(new Date(2026, 10, 30, 12, 0), now)).toBe('3 päivää sitten');
  });
});
