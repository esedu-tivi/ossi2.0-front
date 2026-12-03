import React, { useState, useEffect } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { internalLink, openInNewTab } from '@/lib/internal-links';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { columnClassName, type DropState } from '@/lib/project-moves';
import { BaseProject, UnitPart } from '../../../types';
import StudentProjectListItem from './StudentProjectListItem';

interface StudentInactiveProjectListProps {
  title: string;
  unitParts: UnitPart[];
  projects: {
    projectId: number;
  }[];
  openEditProject: (project: BaseProject) => void;
  dropState?: DropState;
}

interface UnitPartAccordionProps {
  unitPart: UnitPart;
  activeProjectIds: number[];
  expanded: number | false;
  handleChange: (id: number) => void;
  openEditProject: (project: BaseProject) => void;
}

const UnitPartAccordion: React.FC<UnitPartAccordionProps> = ({ unitPart, activeProjectIds, expanded, handleChange, openEditProject }) => {
  const [inactiveProjects, setInactiveProjects] = useState<BaseProject[]>([]);

  useEffect(() => {
    setInactiveProjects(unitPart.projects.filter((project) => !activeProjectIds.includes(project.id)));
  }, [activeProjectIds, unitPart]);

  const isExpanded = expanded === unitPart.id;

  return (
    <div className="border-b last:border-b-0">
      <div className="flex items-center transition-colors hover:bg-accent">
        <button
          onClick={() => handleChange(unitPart.id)}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 py-3 pl-4 text-left text-sm font-medium"
        >
          <span>{unitPart.name}</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
        </button>
        {/* The theme's content in a new tab, keeping the login (see openInNewTab). */}
        <a
          href={internalLink('theme', unitPart.id)}
          onClick={event => openInNewTab(event, internalLink('theme', unitPart.id))}
          onAuxClick={event => openInNewTab(event, internalLink('theme', unitPart.id))}
          className="mr-2 shrink-0 rounded p-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
          aria-label={`Avaa teema ${unitPart.name} uuteen välilehteen`}
          title="Avaa teema uuteen välilehteen"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
      {isExpanded && (
        <div className="px-4 pb-3">
          <div className="flex flex-col gap-1">
            {/* Only one theme is open at a time, so the indexes run from 0 in the column. */}
            {inactiveProjects.map((project, index) => (
              <Draggable key={project.id} draggableId={`available-${project.id}`} index={index} disableInteractiveElementBlocking>
                {(drag, dragSnapshot) => (
                  <StudentProjectListItem
                    project={project}
                    openEditProject={() => openEditProject(project)}
                    drag={drag}
                    isDragging={dragSnapshot.isDragging}
                  />
                )}
              </Draggable>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const StudentInactiveProjectList: React.FC<StudentInactiveProjectListProps> = ({ title, unitParts, projects, openEditProject, dropState }) => {
  const [expanded, setExpanded] = useState<number | false>(false);
  const [activeProjectIds, setActiveProjectIds] = useState<number[]>([]);

  useEffect(() => {
    setActiveProjectIds(projects.map((p) => p.projectId));
  }, [projects]);

  const handleChange = (id: number) => {
    setExpanded(expanded === id ? false : id);
  };

  const handleOpenEditProject = (project: BaseProject) => {
    openEditProject(project);
  };

  return (
    <Card className={columnClassName(dropState)}>
      <CardHeader className="bg-primary rounded-t-xl px-6 py-3">
        <CardTitle className="text-center text-primary-foreground">{title}</CardTitle>
      </CardHeader>
      {/* Dropping a project at work anywhere in the column cancels its selection. */}
      <Droppable droppableId="available" isDropDisabled={dropState === 'blocked'}>
        {(provided, snapshot) => (
          <div ref={provided.innerRef} {...provided.droppableProps} className={cn('min-h-[160px] flex-1 rounded-b-xl pt-6', snapshot.isDraggingOver && 'bg-primary/5')}>
            {unitParts.map((part) => (
              <UnitPartAccordion
                key={part.id}
                unitPart={part}
                activeProjectIds={activeProjectIds}
                expanded={expanded}
                handleChange={handleChange}
                openEditProject={handleOpenEditProject}
              />
            ))}
            <div className="hidden">{provided.placeholder}</div>
          </div>
        )}
      </Droppable>
    </Card>
  );
};

export default StudentInactiveProjectList;
