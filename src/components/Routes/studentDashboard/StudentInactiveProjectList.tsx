// The "Projektit" column of the student's board: the projects not started yet, by
// qualification unit and theme. A unit is a card; opening it shows its themes, and opening a
// theme shows its projects to start. A unit card shows how far the student is in it (see
// lib/unit-progress.ts). Only one unit and one theme are open at a time, and
// the open ones are remembered in the browser tab. A teacher sees the same column on a student's
// page, without dragging.
import React, { useState, useEffect } from 'react';
import { useRememberedState } from '@/hooks/useRememberedState';
import { ChevronDown, ExternalLink, Lock } from 'lucide-react';
import { internalLink, openInNewTab } from '@/lib/internal-links';
import { Draggable, Droppable } from '@hello-pangea/dnd';
import { cn } from '@/lib/utils';
import { type DropState } from '@/lib/project-moves';
import BoardColumn from './BoardColumn';
import { NotStartedIcon } from './board-status';
import { BaseProject, UnitPart } from '../../../types';
import StudentProjectListItem from './StudentProjectListItem';
import TeamMembers from '@/components/Teams/TeamMembers';
import type { UnitProgress } from '@/lib/unit-progress';
import { UnitProgressBar } from './UnitProgressBar';

/** A qualification unit of the student with its themes. */
export interface StudentUnit {
  id: number;
  name: string;
  parts: UnitPart[];
}

interface StudentInactiveProjectListProps {
  title: string;
  units: StudentUnit[];
  projects: {
    projectId: number;
  }[];
  openEditProject: (project: BaseProject) => void;
  dropState?: DropState;
  /** Under the title; the student's own board tells how to start a project. */
  description?: string;
  /** A teacher's view of the board: the cards cannot be dragged. */
  readOnly?: boolean;
  /** Whose board it is, when a teacher looks at it: also keeps its open unit apart. */
  studentId?: string | number;
  /** How far the student is in a unit, shown on its card. */
  progressOf?: (unit: StudentUnit) => UnitProgress;
  /** Shown when there are no units, e.g. when all of them are done. */
  emptyText?: string;
}

interface UnitPartAccordionProps {
  unitPart: UnitPart;
  activeProjectIds: number[];
  expanded: number | false;
  handleChange: (id: number) => void;
  openEditProject: (project: BaseProject) => void;
  readOnly: boolean;
  studentId?: string | number;
}

const UnitPartAccordion: React.FC<UnitPartAccordionProps> = ({ unitPart, activeProjectIds, expanded, handleChange, openEditProject, readOnly, studentId }) => {
  const [inactiveProjects, setInactiveProjects] = useState<BaseProject[]>([]);

  useEffect(() => {
    setInactiveProjects(unitPart.projects.filter((project) => !activeProjectIds.includes(project.id)));
  }, [activeProjectIds, unitPart]);

  const isExpanded = expanded === unitPart.id;

  return (
    <div>
      <div className="flex items-center rounded-md transition-colors hover:bg-accent">
        <button
          onClick={() => handleChange(unitPart.id)}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-2 text-left text-sm font-medium"
        >
          <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`} />
          <span className="min-w-0 flex-1">{unitPart.name}</span>
          <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{inactiveProjects.length}</span>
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
        <div className="pb-2 pl-2">
          <div className="flex flex-col gap-2">
            {/* Only one theme is open at a time, so the indexes run from 0 in the column. */}
            {inactiveProjects.map((project, index) => (
              <Draggable key={project.id} draggableId={`available-${project.id}`} index={index} isDragDisabled={readOnly} disableInteractiveElementBlocking>
                {(drag, dragSnapshot) => (
                  <StudentProjectListItem
                    project={project}
                    openEditProject={() => openEditProject(project)}
                    drag={drag}
                    isDragging={dragSnapshot.isDragging}
                    icon={project.testAccess?.open === false ? <Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Lukittu" /> : <NotStartedIcon />}
                    context={project.testAccess?.open === false
                      ? project.type === 'DEMO' ? 'Lukittu: avautuu, kun tutkinnon osan muut projektit on tehty' : 'Lukittu: avautuu, kun teeman muut projektit on tehty'
                      : undefined}
                    details={<>
                      {Number(project.duration) > 0 && <span className="mt-1.5 block text-xs text-muted-foreground">Arvioitu kesto {project.duration} pv</span>}
                      {project.type === 'GROUP' && <TeamMembers projectId={project.id} studentId={studentId} className="mt-1" />}
                    </>}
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

const StudentInactiveProjectList: React.FC<StudentInactiveProjectListProps> = ({
  title, units, projects, openEditProject, dropState, description = 'Valitse teemasta projekti ja aloita se.', readOnly = false, studentId,
  progressOf, emptyText = 'Sinulle ei ole vielä valittu tutkinnon osia.',
}) => {
  const storageKey = studentId === undefined ? 'board' : `board.${studentId}`;
  // With one unit it is open at first; otherwise all are closed until the student opens one.
  const [openUnit, setOpenUnit] = useRememberedState<number | false>(`${storageKey}.openUnit`, units.length === 1 ? units[0].id : false);
  const [expanded, setExpanded] = useRememberedState<number | false>(`${storageKey}.openTheme`, false);
  const [activeProjectIds, setActiveProjectIds] = useState<number[]>([]);

  useEffect(() => {
    setActiveProjectIds(projects.map((p) => p.projectId));
  }, [projects]);

  const handleChange = (id: number) => {
    setExpanded(expanded === id ? false : id);
  };

  /** Opening a unit closes the others and their theme. */
  const toggleUnit = (id: number) => {
    setOpenUnit(openUnit === id ? false : id);
    setExpanded(false);
  };

  const available = (part: UnitPart) => part.projects.filter(project => !activeProjectIds.includes(project.id)).length;

  const handleOpenEditProject = (project: BaseProject) => {
    openEditProject(project);
  };

  return (
    <BoardColumn title={title} icon={<NotStartedIcon />} description={description} dropState={dropState}>
      {/* Dropping a project at work anywhere in the column cancels its selection. */}
      <Droppable droppableId="available" isDropDisabled={dropState === 'blocked'}>
        {(provided, snapshot) => (
          <div ref={provided.innerRef} {...provided.droppableProps} className={cn('min-h-[160px] flex-1 space-y-0.5 rounded-b-md px-2 pb-2', snapshot.isDraggingOver && 'bg-primary/5')}>
            {units.length === 0 && <p className="p-2 text-sm text-muted-foreground">{emptyText}</p>}
            <div className="flex flex-col gap-2">
              {units.map(unit => {
                const isOpen = openUnit === unit.id;
                const count = unit.parts.reduce((sum, part) => sum + available(part), 0);
                const panelId = `unit-${unit.id}-themes`;
                const progress = progressOf?.(unit);
                return (
                  <div key={unit.id} className={cn('rounded-lg border bg-card', isOpen && 'border-primary/40 shadow-sm')}>
                    <button
                      onClick={() => toggleUnit(unit.id)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-start gap-2 rounded-lg p-3 text-left hover:bg-accent"
                    >
                      <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{unit.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {unit.parts.length} {unit.parts.length === 1 ? 'teema' : 'teemaa'} · {count} {count === 1 ? 'projekti' : 'projektia'} aloitettavissa
                        </span>
                        {progress && <UnitProgressBar unitName={unit.name} progress={progress} className="mt-2" />}
                      </span>
                    </button>
                    {isOpen && (
                      <div id={panelId} className="space-y-0.5 border-t px-1 py-1">
                        {unit.parts.length === 0 && <p className="p-2 text-sm text-muted-foreground">Tutkinnon osalla ei ole vielä teemoja.</p>}
                        {unit.parts.map(part => (
                          <UnitPartAccordion
                            key={part.id}
                            unitPart={part}
                            activeProjectIds={activeProjectIds}
                            expanded={expanded}
                            handleChange={handleChange}
                            openEditProject={handleOpenEditProject}
                            readOnly={readOnly}
                            studentId={studentId}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="hidden">{provided.placeholder}</div>
          </div>
        )}
      </Droppable>
    </BoardColumn>
  );
};

export default StudentInactiveProjectList;
