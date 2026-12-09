// How far a student is in a qualification unit on the project board: the share of the unit's
// projects accepted. A project in several themes of the unit counts once. A unit with all its
// projects accepted is done, and its card moves to the "Valmiit" column.
import { ProjectStatus, type StudentProject } from '@/types';
import type { StudentUnit } from '@/components/Routes/studentDashboard/StudentInactiveProjectList';

export interface UnitProgress {
  accepted: number;
  total: number;
  /** 0–100, rounded down so that 100 means done. */
  percent: number;
  done: boolean;
}

export function unitProgress(unit: StudentUnit, assignedProjects: StudentProject[]): UnitProgress {
  // Ids as text: the API gives them as GraphQL IDs, the types as numbers.
  const projectIds = new Set(unit.parts.flatMap(part => part.projects.map(project => String(project.id))));
  const accepted = new Set(assignedProjects
    .filter(p => p.projectStatus === ProjectStatus.Accepted && projectIds.has(String(p.parentProject.id)))
    .map(p => String(p.parentProject.id))).size;
  const total = projectIds.size;
  return { accepted, total, percent: total ? Math.floor((accepted / total) * 100) : 0, done: total > 0 && accepted === total };
}
