import React from 'react';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { columnClassName, type DropState, type ProjectColumn } from '@/lib/project-moves';
import { ProjectStatus, StudentProject } from '../../../types';
import StudentProjectListItem from './StudentProjectListItem';
import ProjectCardDetails from './ProjectCardDetails';

interface StudentProjectListProps {
  title: string;
  column: ProjectColumn;
  projects: StudentProject[];
  openEditProject: (project: number) => void;
  dropState?: DropState;
}

const StudentProjectList: React.FC<StudentProjectListProps> = ({ title, column, projects, openEditProject, dropState }) => {
  return (
    <Card className={columnClassName(dropState)}>
      <CardHeader className="bg-primary rounded-t-xl px-6 py-3">
        <CardTitle className="text-center text-primary-foreground">{title}</CardTitle>
      </CardHeader>
      <Droppable droppableId={column} isDropDisabled={dropState === 'blocked'}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={cn('flex min-h-[160px] flex-1 flex-col gap-1 overflow-auto rounded-b-xl px-6 pt-6', snapshot.isDraggingOver && 'bg-primary/5')}
          >
            {projects.map((project, index) => (
              <Draggable key={project.parentProject.id} draggableId={`assigned-${project.parentProject.id}`} index={index} disableInteractiveElementBlocking>
                {(drag, dragSnapshot) => (
                  <StudentProjectListItem
                    project={project.parentProject}
                    openEditProject={() => openEditProject(project.parentProject.id)}
                    needsCorrections={project.projectStatus === ProjectStatus.Rejected}
                    drag={drag}
                    isDragging={dragSnapshot.isDragging}
                    details={<ProjectCardDetails project={project} />}
                  />
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </Card>
  );
};

export default StudentProjectList;
