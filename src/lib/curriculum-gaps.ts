// What is missing in a qualification's content (the content editor): units without themes,
// themes without projects, projects without osaamiset, and osaamiset no active project gives.

export interface TreeProject {
  id: string;
  name: string;
  isActive: boolean;
  type: string;
  competenceRequirements: { id: number | string }[];
}

export interface TreePart {
  id: number | string;
  name: string;
  projects: TreeProject[];
}

export interface TreeRequirement {
  id: number | string;
  description: string;
}

export interface TreeUnit {
  id: number | string;
  name: string;
  scope: number | null;
  isMandatory: boolean | null;
  isActive: boolean | null;
  isLocal: boolean | null;
  competenceRequirementGroups: { id: number | string; title: string | null; requirements: TreeRequirement[] }[];
  parts: TreePart[];
}

export const projectHasNoCompetences = (project: TreeProject) => project.competenceRequirements.length === 0;

export function partGaps(part: TreePart) {
  return {
    noProjects: part.projects.length === 0,
    projectsWithoutCompetences: part.projects.filter(projectHasNoCompetences).length,
  };
}

export const partHasGaps = (part: TreePart) => {
  const gaps = partGaps(part);
  return gaps.noProjects || gaps.projectsWithoutCompetences > 0;
};

export interface Coverage {
  project: TreeProject;
  part: TreePart;
}

/** A unit's osaamiset and which active projects of its themes give each; a unit not in use has no gaps. */
export function unitGaps(unit: TreeUnit) {
  const requirements = unit.competenceRequirementGroups.flatMap(group => group.requirements);
  const coveredBy = new Map<string, Coverage[]>();
  for (const part of unit.parts) {
    for (const project of part.projects) {
      if (!project.isActive) continue;
      for (const requirement of project.competenceRequirements) {
        const key = String(requirement.id);
        const list = coveredBy.get(key) ?? [];
        if (!list.some(c => c.project.id === project.id)) list.push({ project, part });
        coveredBy.set(key, list);
      }
    }
  }
  const inUse = unit.isActive !== false;
  const uncovered = inUse ? requirements.filter(r => !coveredBy.has(String(r.id))) : [];
  return {
    inUse,
    requirements,
    coveredBy,
    uncovered,
    noParts: inUse && unit.parts.length === 0,
    partsWithGaps: inUse ? unit.parts.filter(partHasGaps).length : 0,
  };
}

export const unitHasGaps = (unit: TreeUnit) => {
  const gaps = unitGaps(unit);
  return gaps.noParts || gaps.uncovered.length > 0 || gaps.partsWithGaps > 0;
};

/** Counts for the whole qualification's units in use. */
export function qualificationGaps(units: TreeUnit[]) {
  const inUse = units.filter(unit => unit.isActive !== false);
  const parts = inUse.flatMap(unit => unit.parts);
  const projects = new Map(parts.flatMap(part => part.projects).map(project => [project.id, project]));
  return {
    units: inUse.length,
    parts: parts.length,
    projects: projects.size,
    unitsWithoutParts: inUse.filter(unit => unit.parts.length === 0).length,
    partsWithoutProjects: parts.filter(part => part.projects.length === 0).length,
    projectsWithoutCompetences: [...projects.values()].filter(projectHasNoCompetences).length,
    uncoveredCompetences: inUse.reduce((sum, unit) => sum + unitGaps(unit).uncovered.length, 0),
  };
}

/** The search's words, lower case; empty when nothing is searched. */
export const searchWords = (search: string) => search.toLocaleLowerCase('fi-FI').split(/\s+/).filter(Boolean);

const matches = (text: string, words: string[]) => {
  const lower = text.toLocaleLowerCase('fi-FI');
  return words.every(word => lower.includes(word));
};

/**
 * The content that a search finds: a unit whose name matches shows all its themes and
 * projects, a theme whose name matches all its projects; otherwise only the themes and
 * projects that match, and the units and themes that have them.
 */
export function searchTree(words: string[]) {
  const all = words.length === 0;
  const projectShown = (project: TreeProject) => all || matches(project.name, words);
  const partWhole = (part: TreePart) => all || matches(part.name, words);
  const partShown = (part: TreePart) => partWhole(part) || part.projects.some(projectShown);
  const unitWhole = (unit: TreeUnit) => all || matches(unit.name, words);
  const unitShown = (unit: TreeUnit) => unitWhole(unit) || unit.parts.some(partShown);
  return {
    units: (units: TreeUnit[]) => units.filter(unitShown),
    parts: (unit: TreeUnit, parts: TreePart[]) => unitWhole(unit) ? parts : parts.filter(partShown),
    projects: (unit: TreeUnit, part: TreePart, projects: TreeProject[]) =>
      unitWhole(unit) || partWhole(part) ? projects : projects.filter(projectShown),
  };
}
