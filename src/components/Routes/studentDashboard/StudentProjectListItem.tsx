// A project card on the student's board, like a GitHub issue card: the status icon and where
// the project is (its theme), the name, labels, and details such as the schedule.
import ProjectTypeIcon from '@/components/common/ProjectTypeIcon';
import React, { type ReactNode } from 'react';
import type { DraggableProvided } from '@hello-pangea/dnd';
import { cn } from '@/lib/utils';
import { BaseProject } from '../../../types';

interface StudentProjectListItemProps {
  project: BaseProject;
  openEditProject: () => void;
  /** Returned for corrections: shown with a label. */
  needsCorrections?: boolean;
  /** When the item can be dragged to another column. */
  drag?: DraggableProvided;
  isDragging?: boolean;
  /** The status icon on the first line. */
  icon?: ReactNode;
  /** Where the project is, e.g. its theme, on the first line. */
  context?: string;
  /** More about the project under its name, e.g. its schedule. */
  details?: ReactNode;
}

const StudentProjectListItem: React.FC<StudentProjectListItemProps> = ({ project, openEditProject, needsCorrections = false, drag, isDragging = false, icon, context, details }) => {
  return (
    <button
      ref={drag?.innerRef}
      {...drag?.draggableProps}
      {...drag?.dragHandleProps}
      onClick={openEditProject}
      className={cn(
        'block w-full rounded-md border bg-card p-3 text-left text-sm shadow-xs transition-colors hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isDragging && 'shadow-lg ring-2 ring-primary',
      )}
    >
      {(icon || context) && (
        <span className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          {icon}
          {context && <span className="truncate">{context}</span>}
        </span>
      )}
      <span className="flex items-start gap-1.5 font-medium leading-snug">
        <ProjectTypeIcon type={project.type} className="mt-0.5" />
        {project.name}
      </span>
      {needsCorrections && (
        <span className="mt-1.5 inline-block rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
          Odottaa korjauksia
        </span>
      )}
      {details}
    </button>
  );
};

export default StudentProjectListItem;
