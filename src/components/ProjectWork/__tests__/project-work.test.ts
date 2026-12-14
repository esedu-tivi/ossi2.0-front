import { describe, expect, it } from 'vitest';
import { byProject, daysText, isLate, matchesSearch, workRows, workTiming, type Work } from '../project-work';

const now = new Date('2026-12-11T10:00:00');
const work = (overrides: Partial<Work>): Work => ({
  studentId: '1', firstName: 'Maija', lastName: 'Meikäläinen', groupId: '5', groupName: 'TVT24',
  projectId: '10', projectName: 'Verkkosivu', projectType: 'NORMAL', duration: 5, status: 'WORKING',
  startDate: '2026-12-01T08:00:00', deadlineDate: null, returnedAt: null, team: null, ...overrides,
});

describe('project work', () => {
  it('is late by the deadline, or else by the estimate from the start, only while at it', () => {
    // Started Tue 1.12., 5 school days: Mon 7.12.
    expect([workTiming(work({}), now).target?.getDate(), workTiming(work({}), now).isDeadline, workTiming(work({}), now).state]).toEqual([7, false, 'late']);
    const deadline = workTiming(work({ deadlineDate: '2026-12-12T00:00:00' }), now);
    expect([deadline.isDeadline, deadline.daysLeft, deadline.state]).toEqual([true, 1, 'soon']);
    expect(isLate(work({ status: 'RETURNED' }), now)).toBe(false);
    expect(isLate(work({ status: 'REJECTED' }), now)).toBe(true);
    expect(workTiming(work({ duration: 0 }), now).target).toBeNull();
  });

  it('puts a group work\'s team in one row', () => {
    const team = { id: '3', members: [{ studentId: '1', firstName: 'A', lastName: 'A' }, { studentId: '2', firstName: 'B', lastName: 'B' }] };
    const rows = workRows([work({ team }), work({ studentId: '2', team }), work({ studentId: '4' })]);
    expect(rows.map(r => [r.key, r.works.map(w => w.studentId)])).toEqual([['t3', ['1', '2']], ['s4', ['4']]]);
  });

  it('lists the projects with the most late first, and searches names and groups', () => {
    const works = [
      work({ projectId: '20', projectName: 'Ajallaan', deadlineDate: '2026-12-20T00:00:00' }),
      work({ studentId: '2', projectId: '20', projectName: 'Ajallaan', status: 'RETURNED' }),
      work({ studentId: '3', firstName: 'Matti', groupName: 'TVT25' }),
    ];
    expect(byProject(works, now).map(p => [p.projectName, p.works.length, p.late, p.waiting])).toEqual([['Verkkosivu', 1, 1, 0], ['Ajallaan', 2, 0, 1]]);
    expect(works.filter(w => matchesSearch(w, 'matti verkko')).map(w => w.studentId)).toEqual(['3']);
    expect(works.filter(w => matchesSearch(w, 'tvt25')).map(w => w.studentId)).toEqual(['3']);
    expect([daysText(-3), daysText(0), daysText(1), daysText(4)]).toEqual(['3 pv myöhässä', 'tänään', 'huomenna', '4 pv']);
  });
});
