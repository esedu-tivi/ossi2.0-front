// The "Valmiit" column bundles accepted projects as the "Projektit" column does: a done unit
// (see unit-progress.ts) with its themes and their accepted projects, and a theme of an unfinished
// unit with all its projects accepted. The projects in a bundle are not listed one by one.
import { ProjectStatus, type StudentProject, type UnitPart } from '@/types';
import type { StudentUnit } from '@/components/Routes/studentDashboard/StudentInactiveProjectList';
import type { UnitProgress } from './unit-progress';

export interface DoneTheme { part: UnitPart; projects: StudentProject[] }
export interface DoneUnit { unit: StudentUnit; progress: UnitProgress; themes: DoneTheme[] }
export interface DoneBundles {
  units: DoneUnit[];
  /** Themes all done in units not done yet, with their unit. */
  themes: (DoneTheme & { unit: StudentUnit })[];
  /** The ids (as text) of the projects in a bundle. */
  bundled: Set<string>;
}

export function doneBundles(progress: { unit: StudentUnit; progress: UnitProgress }[], assignedProjects: StudentProject[]): DoneBundles {
  const accepted = new Map(assignedProjects
    .filter(p => p.projectStatus === ProjectStatus.Accepted)
    .map(p => [String(p.parentProject.id), p]));
  const acceptedOf = (part: UnitPart) => part.projects.map(p => accepted.get(String(p.id))).filter((p): p is StudentProject => !!p);
  const bundled = new Set<string>();
  const add = (projects: StudentProject[]) => projects.forEach(p => bundled.add(String(p.parentProject.id)));

  const units: DoneUnit[] = [];
  const themes: DoneBundles['themes'] = [];
  for (const { unit, progress: unitProgress } of progress) {
    if (unitProgress.done) {
      const unitThemes = unit.parts.map(part => ({ part, projects: acceptedOf(part) })).filter(t => t.projects.length > 0);
      unitThemes.forEach(t => add(t.projects));
      units.push({ unit, progress: unitProgress, themes: unitThemes });
      continue;
    }
    for (const part of unit.parts) {
      const projects = acceptedOf(part);
      if (part.projects.length > 0 && projects.length === part.projects.length) {
        add(projects);
        themes.push({ unit, part, projects });
      }
    }
  }
  return { units, themes, bundled };
}
