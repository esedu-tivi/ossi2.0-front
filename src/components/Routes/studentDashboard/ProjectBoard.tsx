// The four columns of a student's project board: the projects to start by unit and theme, at
// work, returned and accepted. A unit card shows how far the student is in the unit; when all
// its projects are accepted or all its osaamiset acknowledged, the card moves to the accepted
// column, bundling its themes and accepted projects, as does a theme with all its projects
// accepted. The student's own board drags projects between them; a teacher sees the same board
// on the student's page without dragging. Put it in a DragDropContext.
import { type DropState, type ProjectColumn } from '@/lib/project-moves';
import { BaseProject, ProjectStatus, StudentProject } from '../../../types';
import StudentProjectList from './StudentProjectList';
import StudentInactiveProjectList, { type StudentUnit } from './StudentInactiveProjectList';
import { AcceptedIcon, ReturnedIcon, WorkingIcon } from './board-status';
import { unitProgress } from '@/lib/unit-progress';
import { doneBundles } from '@/lib/done-bundles';
import DoneBundles from './DoneBundles';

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
  /** The units done by their osaamiset (completedQualificationUnitIds). */
  completedUnitIds?: readonly (string | number)[];
}

const ProjectBoard = ({ units, assignedProjects, onOpenAvailable, onOpenAssigned, dropState, studentId, completedUnitIds }: ProjectBoardProps) => {
  const readOnly = studentId !== undefined;
  const parts = units.flatMap(unit => unit.parts);
  // The theme of a project, shown on its card.
  const themeOf = (projectId: number) => parts.find(part => part.projects.some(p => p.id === projectId))?.name;
  const withStatus = (status: ProjectStatus) => assignedProjects.filter(p => p.projectStatus === status);
  const common = { themeOf, openEditProject: onOpenAssigned, readOnly, studentId };
  const progress = units.map(unit => ({ unit, progress: unitProgress(unit, assignedProjects, completedUnitIds) }));
  const doneUnits = progress.filter(p => p.progress.done);
  // Done units and themes are bundled in "Valmiit"; their projects are not listed one by one.
  const bundles = doneBundles(progress, assignedProjects);
  const accepted = withStatus(ProjectStatus.Accepted);
  const progressOf = (unit: StudentUnit) => progress.find(p => p.unit === unit)!.progress;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <StudentInactiveProjectList
        title="Projektit"
        units={progress.filter(p => !p.progress.done).map(p => p.unit)}
        progressOf={progressOf}
        emptyText={doneUnits.length ? 'Kaikki tutkinnon osat ovat valmiita.' : undefined}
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
        header={<DoneBundles bundles={bundles} openProject={onOpenAssigned} studentId={studentId} />}
        dropState={dropState?.('accepted')}
        count={accepted.length}
        projects={accepted.filter(p => !bundles.bundled.has(String(p.parentProject.id)))}
      />
    </div>
  );
};

export default ProjectBoard;
