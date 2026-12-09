// The four columns of a student's project board: the projects to start by unit and theme, at
// work, returned and accepted. A unit card shows how far the student is in the unit; when all
// its projects are accepted, the card moves to the accepted column. The student's own board drags projects between them; a teacher
// sees the same board on the student's page without dragging. Put it in a DragDropContext.
import { type DropState, type ProjectColumn } from '@/lib/project-moves';
import { BaseProject, ProjectStatus, StudentProject } from '../../../types';
import StudentProjectList from './StudentProjectList';
import StudentInactiveProjectList, { type StudentUnit } from './StudentInactiveProjectList';
import { AcceptedIcon, ReturnedIcon, WorkingIcon } from './board-status';
import { unitProgress, type UnitProgress } from '@/lib/unit-progress';
import { UnitProgressBar } from './UnitProgressBar';

/** The units done, at the top of the accepted column. */
const DoneUnits = ({ units }: { units: { unit: StudentUnit; progress: UnitProgress }[] }) => units.length === 0 ? null : (
  <ul aria-label="Valmiit tutkinnon osat" className="flex flex-col gap-2 px-2 pb-2">
    {units.map(({ unit, progress }) => (
      <li key={unit.id} className="rounded-lg border border-purple-600/30 bg-card p-3 dark:border-purple-400/30">
        <span className="flex items-start gap-2">
          <AcceptedIcon />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{unit.name}</span>
            <span className="block text-xs text-muted-foreground">Tutkinnon osan projektit tehty</span>
          </span>
        </span>
        <UnitProgressBar unitName={unit.name} progress={progress} className="mt-2" />
      </li>
    ))}
  </ul>
);

interface ProjectBoardProps {
  units: StudentUnit[];
  assignedProjects: StudentProject[];
  /** A project not started yet is opened. */
  onOpenAvailable: (project: BaseProject) => void;
  /** A started project is opened, by its id. */
  onOpenAssigned: (projectId: number) => void;
  dropState?: (column: ProjectColumn) => DropState;
  /** A teacher's view: whose board it is, and nothing is dragged. */
  studentId?: string | number;
}

const ProjectBoard = ({ units, assignedProjects, onOpenAvailable, onOpenAssigned, dropState, studentId }: ProjectBoardProps) => {
  const readOnly = studentId !== undefined;
  const parts = units.flatMap(unit => unit.parts);
  // The theme of a project, shown on its card.
  const themeOf = (projectId: number) => parts.find(part => part.projects.some(p => p.id === projectId))?.name;
  const withStatus = (status: ProjectStatus) => assignedProjects.filter(p => p.projectStatus === status);
  const common = { themeOf, openEditProject: onOpenAssigned, readOnly, studentId };
  const progress = units.map(unit => ({ unit, progress: unitProgress(unit, assignedProjects) }));
  const doneUnits = progress.filter(p => p.progress.done);
  const progressOf = (unit: StudentUnit) => progress.find(p => p.unit === unit)!.progress;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <StudentInactiveProjectList
        title="Projektit"
        units={progress.filter(p => !p.progress.done).map(p => p.unit)}
        progressOf={progressOf}
        emptyText={doneUnits.length ? 'Kaikkien tutkinnon osien projektit on tehty.' : undefined}
        projects={assignedProjects.map(p => ({ projectId: p.parentProject.id }))}
        openEditProject={onOpenAvailable}
        dropState={dropState?.('available')}
        description={readOnly ? 'Teemat ja projektit, joita opiskelija ei ole vielä aloittanut.' : undefined}
        readOnly={readOnly}
        studentId={studentId}
      />
      <StudentProjectList
        {...common}
        title="Työn alla"
        icon={<WorkingIcon />}
        description="Kesken olevat ja korjattavaksi palautetut."
        column="working"
        dropState={dropState?.('working')}
        // Projects returned for corrections first.
        projects={[...withStatus(ProjectStatus.Rejected), ...withStatus(ProjectStatus.Working)]}
      />
      <StudentProjectList
        {...common}
        title="Palautetut"
        icon={<ReturnedIcon />}
        description="Odottavat opettajan arviointia."
        column="returned"
        dropState={dropState?.('returned')}
        projects={withStatus(ProjectStatus.Returned)}
      />
      <StudentProjectList
        {...common}
        title="Valmiit"
        icon={<AcceptedIcon />}
        description="Hyväksytyt projektit ja tehdyt tutkinnon osat."
        column="accepted"
        header={<DoneUnits units={doneUnits} />}
        dropState={dropState?.('accepted')}
        projects={withStatus(ProjectStatus.Accepted)}
      />
    </div>
  );
};

export default ProjectBoard;
