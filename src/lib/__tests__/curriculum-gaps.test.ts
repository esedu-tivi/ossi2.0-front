import { describe, expect, it } from 'vitest';
import { partGaps, qualificationGaps, searchTree, searchWords, unitGaps, unitHasGaps, type TreeProject, type TreeUnit } from '../curriculum-gaps';

const project = (id: string, competences: number[], isActive = true): TreeProject =>
  ({ id, name: `Projekti ${id}`, isActive, type: 'NORMAL', competenceRequirements: competences.map(c => ({ id: c })) });

const unit = (overrides: Partial<TreeUnit> = {}): TreeUnit => ({
  id: 1, name: 'Ohjelmointi', scope: 15, isMandatory: true, isActive: true, isLocal: false,
  competenceRequirementGroups: [{ id: 1, title: 'Opiskelija osaa', requirements: [{ id: 11, description: 'A' }, { id: 12, description: 'B' }, { id: 13, description: 'C' }] }],
  parts: [
    { id: 10, name: 'Teema 1', projects: [project('1', [11]), project('2', [11, 12])] },
    { id: 20, name: 'Teema 2', projects: [project('3', [13], false), project('4', [])] },
    { id: 30, name: 'Teema 3', projects: [] },
  ],
  ...overrides,
});

describe('curriculum gaps', () => {
  it('finds the osaamiset no active project gives, and which projects give the others', () => {
    const gaps = unitGaps(unit());
    expect(gaps.uncovered.map(r => r.id)).toEqual([13]);
    expect(gaps.coveredBy.get('11')!.map(c => c.project.id)).toEqual(['1', '2']);
    expect(gaps.coveredBy.get('12')!.map(c => c.part.id)).toEqual([10]);
    expect(gaps.partsWithGaps).toBe(2);
    expect(gaps.noParts).toBe(false);
  });

  it('tells a theme without projects and its projects without osaamiset', () => {
    expect(partGaps(unit().parts[1])).toEqual({ noProjects: false, projectsWithoutCompetences: 1 });
    expect(partGaps(unit().parts[2])).toEqual({ noProjects: true, projectsWithoutCompetences: 0 });
  });

  it('shows no gaps for a unit not in use', () => {
    const gaps = unitGaps(unit({ isActive: false, parts: [] }));
    expect(gaps.uncovered).toEqual([]);
    expect(gaps.noParts).toBe(false);
    expect(unitHasGaps(unit({ isActive: false, parts: [] }))).toBe(false);
    expect(unitHasGaps(unit({ parts: [] }))).toBe(true);
  });

  it('counts the gaps of the units in use, each project once', () => {
    const shared = project('2', [11, 12]);
    const units = [
      unit({ parts: [{ id: 10, name: 'Teema 1', projects: [shared] }, { id: 11, name: 'Teema 1b', projects: [shared, project('4', [])] }] }),
      unit({ id: 2, parts: [] }),
      unit({ id: 3, isActive: false, parts: [] }),
    ];
    expect(qualificationGaps(units)).toEqual({
      units: 2, parts: 2, projects: 2, unitsWithoutParts: 1, partsWithoutProjects: 0, projectsWithoutCompetences: 1, uncoveredCompetences: 1 + 3,
      unitsWithoutDemo: 1, unitsWithManyDemos: 0,
    });
  });

  it('wants one active näyttö in every unit with themes', () => {
    const demo = (id: string, isActive = true): TreeProject => ({ ...project(id, [11]), type: 'DEMO', isActive });
    const withDemos = (...demos: TreeProject[]) => unit({ parts: [{ id: 10, name: 'Teema 1', projects: [project('1', [11, 12, 13]), ...demos] }] });

    expect([unitGaps(withDemos()).noDemo, unitHasGaps(withDemos())]).toEqual([true, true]);
    expect(unitGaps(withDemos(demo('5', false))).noDemo).toBe(true);
    const one = unitGaps(withDemos(demo('5')));
    expect([one.noDemo, one.manyDemos, one.demos.map(d => d.id)]).toEqual([false, false, ['5']]);
    expect(unitHasGaps(withDemos(demo('5')))).toBe(false);
    expect(unitGaps(withDemos(demo('5'), demo('6'))).manyDemos).toBe(true);
    expect(qualificationGaps([withDemos(demo('5'), demo('6')), withDemos(), unit({ id: 3, isActive: false, parts: [] })]))
      .toMatchObject({ unitsWithoutDemo: 1, unitsWithManyDemos: 1 });
  });

  it('searches the names of units, themes and projects', () => {
    const units = [unit(), unit({ id: 2, name: 'Tietoverkot', parts: [{ id: 40, name: 'Verkon perusteet', projects: [project('9', [])] }] })];
    const ids = (items: { id: number | string }[]) => items.map(item => item.id);

    // A project's name: its unit and theme, and only it.
    const byProject = searchTree(searchWords('projekti 3'));
    expect(ids(byProject.units(units))).toEqual([1]);
    expect(ids(byProject.parts(units[0], units[0].parts))).toEqual([20]);
    expect(ids(byProject.projects(units[0], units[0].parts[1], units[0].parts[1].projects))).toEqual(['3']);

    // A theme's name: all its projects.
    const byTheme = searchTree(searchWords('VERKON'));
    expect(ids(byTheme.units(units))).toEqual([2]);
    expect(ids(byTheme.projects(units[1], units[1].parts[0], units[1].parts[0].projects))).toEqual(['9']);

    // A unit's name: all its themes.
    const byUnit = searchTree(searchWords('ohjelm'));
    expect(ids(byUnit.parts(units[0], units[0].parts))).toEqual([10, 20, 30]);

    expect(searchTree(searchWords('  ')).units(units)).toHaveLength(2);
    expect(searchTree(searchWords('eduroam')).units(units)).toEqual([]);
  });
});
