import { describe, expect, it } from 'vitest';
import { ProjectStatus } from '@/types';
import { allowedColumns, projectMove } from '../project-moves';

describe('projectMove', () => {
  it('starts a project dropped on Työn alla', () => {
    expect(projectMove('available', 'working')).toBe('assign');
  });

  it('returns a project at work or returned for corrections', () => {
    expect(projectMove('working', 'returned', ProjectStatus.Working)).toBe('return');
    expect(projectMove('working', 'returned', ProjectStatus.Rejected)).toBe('return');
  });

  it('does not return a quick test for review (issue #77)', () => {
    expect(projectMove('working', 'returned', ProjectStatus.Working, 'QUICK_TEST')).toBeNull();
    expect(allowedColumns('working', ProjectStatus.Working, 'QUICK_TEST')).not.toContain('returned');
    expect(projectMove('working', 'returned', ProjectStatus.Working, 'TEST')).toBeNull();
    expect(projectMove('working', 'returned', ProjectStatus.Working, 'EXTERNAL')).toBeNull();
    // Quitting a group work is cancelling it (the student leaves the team).
    expect(projectMove('working', 'available', ProjectStatus.Working, 'GROUP')).toBe('cancelSelection');
  });

  it('cancels a return', () => {
    expect(projectMove('returned', 'working', ProjectStatus.Returned)).toBe('cancelReturn');
  });

  it('cancels the selection of a project at work only', () => {
    expect(projectMove('working', 'available', ProjectStatus.Working)).toBe('cancelSelection');
    expect(projectMove('working', 'available', ProjectStatus.Rejected)).toBeNull();
  });

  it('does not allow accepting or other moves', () => {
    expect(projectMove('returned', 'accepted', ProjectStatus.Returned)).toBeNull();
    expect(projectMove('working', 'accepted', ProjectStatus.Working)).toBeNull();
    expect(projectMove('available', 'returned')).toBeNull();
    expect(projectMove('accepted', 'working', ProjectStatus.Accepted)).toBeNull();
    expect(projectMove('returned', 'available', ProjectStatus.Returned)).toBeNull();
    expect(projectMove('working', 'working', ProjectStatus.Working)).toBeNull();
  });
});

describe('allowedColumns', () => {
  it('lists the columns a project can be dropped on', () => {
    expect(allowedColumns('available')).toEqual(['working']);
    expect(allowedColumns('working', ProjectStatus.Working)).toEqual(['available', 'returned']);
    expect(allowedColumns('working', ProjectStatus.Rejected)).toEqual(['returned']);
    expect(allowedColumns('returned', ProjectStatus.Returned)).toEqual(['working']);
    expect(allowedColumns('accepted', ProjectStatus.Accepted)).toEqual([]);
  });
});
