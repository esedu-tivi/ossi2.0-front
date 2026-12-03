import { describe, it, expect } from 'vitest';
import { nextSteps } from '../next-steps';
import type { ProjectStatus } from '../study-plan-units';

const competence = (id: number) => ({ id, description: `osaaminen ${id}` });
const project = (id: number, competences: number[]) => ({ id, name: `P${id}`, competenceRequirements: competences.map(competence) });

const units = [
  {
    id: 1, name: 'Ohjelmointi', scope: 25,
    competenceRequirementGroups: [{ id: 1, title: 'g', requirements: [1, 2, 3, 4, 5].map(competence) }],
    parts: [
      { id: 10, name: 'Teema 1', projects: [project(100, [1]), project(101, [2]), project(102, [3])] },
      { id: 11, name: 'Teema 2', projects: [project(103, []), project(104, [3]), project(100, [1])] },
    ],
  },
  {
    id: 2, name: 'Verkot', scope: 15,
    competenceRequirementGroups: [{ id: 2, title: 'g', requirements: [6, 7].map(competence) }],
    parts: [{ id: 20, name: 'Teema 3', projects: [project(200, [6])] }],
  },
];

const statuses = (entries: [number, ProjectStatus][]) => new Map(entries.map(([id, s]) => [String(id), s]));

describe('nextSteps', () => {
  it('puts the projects to fix first, then those worked on', () => {
    const steps = nextSteps(units, statuses([[101, 'WORKING'], [102, 'REJECTED'], [100, 'ACCEPTED']]), new Set(), new Set());
    expect(steps.inProgress.map(p => [p.id, p.status])).toEqual([[102, 'REJECTED'], [101, 'WORKING']]);
  });

  it('lists projects not started in order, skipping those whose osaamiset are acknowledged', () => {
    // 3 is acknowledged: 104 gives nothing new. 103 has no osaamiset linked, so it stays.
    const steps = nextSteps(units, statuses([[100, 'ACCEPTED']]), new Set(['3']), new Set());
    expect(steps.next.map(p => p.id)).toEqual([101, 103, 200]);
    expect(steps.next.find(p => p.id === 103)!.competencesLeft).toBeNull();
    expect(steps.next.find(p => p.id === 101)!).toMatchObject({ unitName: 'Ohjelmointi', partName: 'Teema 1', competencesLeft: 1 });
  });

  it('shows at most the limit and nothing from a unit acknowledged whole', () => {
    const steps = nextSteps(units, new Map(), new Set(), new Set(['1']), 5);
    expect(steps.next.map(p => p.id)).toEqual([200]);
    expect(steps.gaps.map(g => g.unitId)).toEqual([2]);
    expect(nextSteps(units, new Map(), new Set(), new Set()).next).toHaveLength(3);
  });

  it('counts per unit the osaamiset not acknowledged that no project gives', () => {
    // Unit 1: 4 and 5 have no project; 5 is acknowledged. Unit 2: 7 has no project.
    const steps = nextSteps(units, new Map(), new Set(['5']), new Set());
    expect(steps.gaps).toEqual([
      { unitId: 1, unitName: 'Ohjelmointi', withoutProject: 1 },
      { unitId: 2, unitName: 'Verkot', withoutProject: 1 },
    ]);
  });
});
