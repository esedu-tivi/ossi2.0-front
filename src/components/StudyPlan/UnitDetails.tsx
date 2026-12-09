// One tutkinnon osa of a student's study plan, from two points of view (issue #65):
// - Polku: teemat and their projects, i.e. what the student does next; each project tells
//   which osaamiset it gives
// - Osaamiset: the ammattitaitovaatimukset and their acknowledgements (HOKS); each osaaminen
//   not yet acknowledged tells in which projects it is gained
// The student starts on Polku, a teacher on Osaamiset.

import ProjectTypeIcon from '@/components/common/ProjectTypeIcon';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import NoCompetencesBadge from '@/components/common/NoCompetencesBadge';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { internalLink } from '@/lib/internal-links';
import type { StudyPlanStudent } from './StudyPlan';
import UnitCompetences, { type Acknowledgement, type CompetenceObservation, type UnitCompletion } from './UnitCompetences';
import { statusClass, statusLabel, type ProjectStatus } from './study-plan-units';

type Unit = NonNullable<StudyPlanStudent['assignedQualificationUnits']>[number];
type Project = Unit['parts'][number]['projects'][number];

export interface CompetenceProject {
  id: number;
  name: string;
  status?: ProjectStatus;
}

function StatusBadge({ status }: { status?: ProjectStatus }) {
  return status
    ? <Badge className={statusClass[status]}>{statusLabel[status]}</Badge>
    : <Badge variant="outline">Ei aloitettu</Badge>;
}

/** The osaamiset a project gives, collapsed to "osaamiset 1/3"; none is a gap a teacher sees. */
function ProjectCompetences({ project, acknowledgements, teacher }: {
  project: Project;
  acknowledgements: Map<string, Acknowledgement>;
  teacher: boolean;
}) {
  const competences = project.competenceRequirements ?? [];
  if (competences.length === 0) {
    return teacher ? <NoCompetencesBadge /> : null;
  }
  const acknowledged = competences.filter(c => acknowledgements.has(String(c.id))).length;
  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none hover:text-foreground">
        osaamiset {acknowledged}/{competences.length}
      </summary>
      <ul className="mt-1 space-y-0.5">
        {competences.map(c => (
          <li key={c.id} className="flex items-start gap-1.5">
            {acknowledgements.has(String(c.id))
              ? <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-green-600" aria-label="Kuitattu" />
              : <Circle className="mt-0.5 size-3 shrink-0" aria-label="Ei kuitattu" />}
            <span>{c.description}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

const UnitDetails = ({ studentId, unit, statusByProject, acknowledgements, observations, completion, canAcknowledge, footer }: {
  studentId: string;
  unit: Unit;
  statusByProject: Map<string, ProjectStatus>;
  acknowledgements: Map<string, Acknowledgement>;
  /** Osaaminen id → the job supervisors' observations. */
  observations?: Map<string, CompetenceObservation[]>;
  completion?: UnitCompletion;
  /** A teacher, admin or counselor: acknowledges, and sees the gaps. */
  canAcknowledge: boolean;
  footer?: ReactNode;
}) => {
  // Osaaminen → the unit's projects that give it; a project may be in several teemat.
  const projectsByCompetence = new Map<string, CompetenceProject[]>();
  const seen = new Set<number>();
  for (const project of unit.parts.flatMap(part => part.projects)) {
    if (seen.has(project.id)) continue;
    seen.add(project.id);
    for (const competence of project.competenceRequirements ?? []) {
      const key = String(competence.id);
      projectsByCompetence.set(key, [
        ...(projectsByCompetence.get(key) ?? []),
        { id: project.id, name: project.name, status: statusByProject.get(String(project.id)) },
      ]);
    }
  }

  return (
    <Tabs defaultValue={canAcknowledge ? 'competences' : 'path'} className="gap-4">
      <TabsList>
        <TabsTrigger value="path">Polku: teemat ja projektit</TabsTrigger>
        <TabsTrigger value="competences">Osaamiset</TabsTrigger>
      </TabsList>

      <TabsContent value="path">
        {unit.parts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tutkinnon osalle ei ole vielä teemoja.</p>
        ) : (
          <ul className="space-y-2">
            {unit.parts.map(part => (
              <li key={part.id} className="rounded border p-3">
                {/* OSSI's links open the student's or the teacher's page by role (#60). */}
                <Link to={internalLink('theme', part.id)} className="font-medium text-primary underline-offset-4 hover:underline">{part.name}</Link>
                {part.projects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Ei projekteja.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {part.projects.map(project => (
                      <li key={project.id} className="text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5">
                            <ProjectTypeIcon type={project.type} />
                            <Link to={internalLink('project', project.id)} className="underline-offset-4 hover:underline">{project.name}</Link>
                          </span>
                          <StatusBadge status={statusByProject.get(String(project.id))} />
                        </div>
                        <ProjectCompetences project={project} acknowledgements={acknowledgements} teacher={canAcknowledge} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </TabsContent>

      <TabsContent value="competences">
        <UnitCompetences
          studentId={studentId}
          unit={unit}
          acknowledgements={acknowledgements}
          observations={observations}
          completion={completion}
          canAcknowledge={canAcknowledge}
          projectsByCompetence={projectsByCompetence}
        />
      </TabsContent>

      {footer && <div className="flex justify-end border-t pt-2">{footer}</div>}
    </Tabs>
  );
};

export default UnitDetails;
