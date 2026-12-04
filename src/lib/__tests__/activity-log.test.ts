import { describe, it, expect } from 'vitest';
import { actionLabel, dayBoundary, describeDetails, personName, targetLink } from '../activity-log';

describe('activity log texts (#87)', () => {
  it('names the actions in Finnish, an unknown one as it is', () => {
    expect(actionLabel('PROJECT_START')).toBe('Aloitti projektin');
    expect(actionLabel('THEME_VIEW')).toBe('Avasi teeman');
    expect(actionLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });

  it('describes the extra information', () => {
    expect(describeDetails({ action: 'QUIZ_ATTEMPT', details: '{"score":80,"passed":true}' })).toEqual(['80 %', 'läpi']);
    expect(describeDetails({ action: 'PROJECT_ACCEPT', details: '{"automatic":true,"acknowledged":2}' })).toEqual(['automaattisesti', 'kuitattu 2 osaamista']);
    expect(describeDetails({ action: 'STAFF_ROLE_CHANGE', details: '{"from":"PENDING","to":"TEACHER"}' })).toEqual(['odottaa hyväksyntää → opettaja']);
    expect(describeDetails({ action: 'COMPETENCE_ACKNOWLEDGE', details: '{"competenceIds":[1,2,3],"method":"RECOGNITION"}' })).toEqual(['3 osaamista', 'tunnistamalla']);
    expect(describeDetails({ action: 'LOGIN', details: '{"method":"microsoft"}' })).toEqual(['Microsoft']);
    expect(describeDetails({ action: 'LOGIN', details: 'not json' })).toEqual([]);
    expect(describeDetails({ action: 'LOGIN', details: null })).toEqual([]);
  });

  it('links a student to their own pages and a teacher to the curriculum', () => {
    expect(targetLink('project', '5', 'student')).toBe('/studentdashboard/projects/5');
    expect(targetLink('part', '3', 'student')).toBe('/studentdashboard/themes/3');
    expect(targetLink('project', '5', 'teacher')).toBe('/teacherprojects/5');
    expect(targetLink('part', '3', 'teacher')).toBe('/qualificationunitparts/3');
  });

  it('names the system and users', () => {
    expect(personName(null)).toBe('Järjestelmä');
    expect(personName({ id: '1', firstName: 'Tessi', lastName: 'Testaaja', scope: 'STUDENT' })).toBe('Tessi Testaaja');
  });

  it('gives a day\'s start and end in local time', () => {
    const start = new Date(dayBoundary('2026-12-04')!);
    const end = new Date(dayBoundary('2026-12-04', true)!);
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([4, 0, 0]);
    expect([end.getDate(), end.getHours(), end.getMinutes()]).toEqual([4, 23, 59]);
    expect(dayBoundary('')).toBeUndefined();
  });
});
