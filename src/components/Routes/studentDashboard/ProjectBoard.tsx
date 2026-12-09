// The four columns of a student's project board: the projects to start by unit and theme, at
// work, returned and accepted. The student's own board drags projects between them; a teacher
// sees the same board on the student's page without dragging. Put it in a DragDropContext.
import { type DropState, type ProjectColumn } from '@/lib/project-moves';
import { BaseProject, ProjectStatus, StudentProject } from '../../../types';
import StudentProjectList from './StudentProjectList';
import StudentInactiveProjectList, { type StudentUnit } from './StudentInactiveProjectList';
import { AcceptedIcon, ReturnedIcon, WorkingIcon } from './board-status';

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

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <StudentInactiveProjectList
        title="Projektit"
        units={units}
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
        description="Hyväksytyt projektit."
        column="accepted"
        dropState={dropState?.('accepted')}
        projects={withStatus(ProjectStatus.Accepted)}
      />
    </div>
  );
};

export default ProjectBoard;
