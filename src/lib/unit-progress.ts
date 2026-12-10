// How far a student is in a qualification unit on the project board: the share of the unit's
// projects accepted. A project in several themes of the unit counts once. A unit is done, and
// its card moves to the "Valmiit" column, when all its projects are accepted, or when all its
// osaamiset are acknowledged (or the whole unit), e.g. for projects done in the old OSSI.
import { ProjectStatus, type StudentProject } from '@/types';
import type { StudentUnit } from '@/components/Routes/studentDashboard/StudentInactiveProjectList';

export interface UnitProgress {
  accepted: number;
  total: number;
  /** 0–100, rounded down so that 100 means done. */
  percent: number;
  done: boolean;
  /** Done by the osaamiset acknowledged, whatever the projects. */
  competencesDone: boolean;
}

export function unitProgress(unit: StudentUnit, assignedProjects: StudentProject[], completedUnitIds: readonly (string | number)[] = []): UnitProgress {
  // Ids as text: the API gives them as GraphQL IDs, the types as numbers.
  const projectIds = new Set(unit.parts.flatMap(part => part.projects.map(project => String(project.id))));
  const accepted = new Set(assignedProjects
    .filter(p => p.projectStatus === ProjectStatus.Accepted && projectIds.has(String(p.parentProject.id)))
    .map(p => String(p.parentProject.id))).size;
  const total = projectIds.size;
  const competencesDone = completedUnitIds.some(id => String(id) === String(unit.id));
  return {
    accepted, total, percent: total ? Math.floor((accepted / total) * 100) : 0,
    done: competencesDone || (total > 0 && accepted === total),
    competencesDone,
  };
}
