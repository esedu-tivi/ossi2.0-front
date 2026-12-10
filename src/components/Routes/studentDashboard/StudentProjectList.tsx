import React, { type ReactNode } from 'react';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { cn } from '@/lib/utils';
import { type DropState, type ProjectColumn } from '@/lib/project-moves';
import { ProjectStatus, StudentProject } from '../../../types';
import StudentProjectListItem from './StudentProjectListItem';
import ProjectCardDetails from './ProjectCardDetails';
import BoardColumn from './BoardColumn';
import TeamMembers from '@/components/Teams/TeamMembers';
import { StatusIcon } from './board-status';

interface StudentProjectListProps {
  title: string;
  icon: ReactNode;
  description: string;
  column: ProjectColumn;
  projects: StudentProject[];
  openEditProject: (project: number) => void;
  dropState?: DropState;
  /** The theme of a project, shown on its card. */
  themeOf?: (projectId: number) => string | undefined;
  /** A teacher's view of the board: the cards cannot be dragged. */
  readOnly?: boolean;
  /** Whose board it is, when a teacher looks at it. */
  studentId?: string | number;
  /** Above the cards, e.g. the units done in the "Valmiit" column. */
  header?: ReactNode;
  /** The number in the title, when not the cards' (e.g. with the bundled projects). */
  count?: number;
}

const StudentProjectList: React.FC<StudentProjectListProps> = ({ title, icon, description, column, projects, openEditProject, dropState, themeOf, readOnly = false, studentId, header, count }) => {
  return (
    <BoardColumn title={title} icon={icon} count={count ?? projects.length} description={description} dropState={dropState}>
      {header}
      <Droppable droppableId={column} isDropDisabled={dropState === 'blocked'}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={cn('flex min-h-[160px] flex-1 flex-col gap-2 rounded-b-md px-2 pb-2', snapshot.isDraggingOver && 'bg-primary/5')}
          >
            {projects.map((project, index) => (
              <Draggable key={project.parentProject.id} draggableId={`assigned-${project.parentProject.id}`} index={index} isDragDisabled={readOnly} disableInteractiveElementBlocking>
                {(drag, dragSnapshot) => (
                  <StudentProjectListItem
                    project={project.parentProject}
                    openEditProject={() => openEditProject(project.parentProject.id)}
                    needsCorrections={project.projectStatus === ProjectStatus.Rejected}
                    drag={drag}
                    isDragging={dragSnapshot.isDragging}
                    icon={<StatusIcon status={project.projectStatus} />}
                    context={themeOf?.(project.parentProject.id)}
                    details={<>
                      <ProjectCardDetails project={project} />
                      {project.parentProject.type === 'GROUP' && <TeamMembers projectId={project.parentProject.id} studentId={studentId} className="mt-1" />}
                    </>}
                  />
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </BoardColumn>
  );
};

export default StudentProjectList;
