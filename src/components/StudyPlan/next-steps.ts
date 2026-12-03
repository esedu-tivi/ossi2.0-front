// What a student does next, from the study plan (issue #67):
// - projects in progress (työn alla, korjattavana) first
// - then the next projects not started, in the order of the units, teemat and projects;
//   skipping a project whose osaamiset are all acknowledged and units acknowledged whole
// - for a teacher: per unit, the osaamiset not acknowledged that no project gives; they are
//   to be agreed in the HOKS as recognised or gained at a workplace

import type { StudyPlanStudent } from './StudyPlan';
import type { ProjectStatus } from './study-plan-units';

type Unit = NonNullable<StudyPlanStudent['assignedQualificationUnits']>[number];

export interface NextProject {
  id: number;
  name: string;
  unitName: string;
  partName: string;
  status?: ProjectStatus;
  /** Osaamiset of the project not yet acknowledged; null when the project has none linked. */
  competencesLeft: number | null;
}

export interface UnitGap {
  unitId: number;
  unitName: string;
  /** Osaamiset not acknowledged that no project of the unit gives. */
  withoutProject: number;
}

export interface NextSteps {
  inProgress: NextProject[];
  next: NextProject[];
  gaps: UnitGap[];
}

const IN_PROGRESS: ProjectStatus[] = ['REJECTED', 'WORKING'];

export function nextSteps(
  units: Unit[],
  statusByProject: Map<string, ProjectStatus>,
  acknowledged: Set<string>,
  completedUnitIds: Set<string>,
  limit = 3,
): NextSteps {
  const inProgress: NextProject[] = [];
  const next: NextProject[] = [];
  const gaps: UnitGap[] = [];
  const seen = new Set<number>();

  for (const unit of units) {
    const completed = completedUnitIds.has(String(unit.id));
    const gainedInProjects = new Set<string>();

    for (const part of unit.parts) {
      for (const project of part.projects) {
        const competences = project.competenceRequirements ?? [];
        competences.forEach(c => gainedInProjects.add(String(c.id)));
        if (seen.has(project.id)) continue;
        seen.add(project.id);

        const status = statusByProject.get(String(project.id));
        const left = competences.filter(c => !acknowledged.has(String(c.id))).length;
        const item: NextProject = {
          id: project.id, name: project.name, unitName: unit.name, partName: part.name, status,
          competencesLeft: competences.length === 0 ? null : left,
        };
        if (status && IN_PROGRESS.includes(status)) inProgress.push(item);
        else if (!status && !completed && (competences.length === 0 || left > 0)) next.push(item);
      }
    }

    if (!completed) {
      const withoutProject = unit.competenceRequirementGroups
        .flatMap(group => group.requirements.map(r => String(r.id)))
        .filter((id, i, all) => all.indexOf(id) === i && !acknowledged.has(id) && !gainedInProjects.has(id)).length;
      if (withoutProject > 0) gaps.push({ unitId: unit.id, unitName: unit.name, withoutProject });
    }
  }

  // Projects to fix come before those being worked on.
  inProgress.sort((a, b) => IN_PROGRESS.indexOf(a.status!) - IN_PROGRESS.indexOf(b.status!));
  return { inProgress, next: next.slice(0, limit), gaps };
}
