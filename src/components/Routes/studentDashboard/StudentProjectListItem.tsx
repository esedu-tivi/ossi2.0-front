import React, { type ReactNode } from 'react';
import type { DraggableProvided } from '@hello-pangea/dnd';
import { cn } from '@/lib/utils';
import { BaseProject } from '../../../types';

interface StudentProjectListItemProps {
  project: BaseProject;
  openEditProject: () => void;
  /** Returned for corrections: shown with a tag and a highlight colour. */
  needsCorrections?: boolean;
  /** When the item can be dragged to another column. */
  drag?: DraggableProvided;
  isDragging?: boolean;
  /** More about the project under its name, e.g. its schedule. */
  details?: ReactNode;
}

const StudentProjectListItem: React.FC<StudentProjectListItemProps> = ({ project, openEditProject, needsCorrections = false, drag, isDragging = false, details }) => {
  return (
    <button
      ref={drag?.innerRef}
      {...drag?.draggableProps}
      {...drag?.dragHandleProps}
      onClick={openEditProject}
      className={cn(
        'w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        needsCorrections && 'border-l-4 border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100',
        isDragging && 'bg-background shadow-lg ring-2 ring-primary',
      )}
    >
      <span className="block font-medium">{project.name}</span>
      {needsCorrections && (
        <span className="mt-1 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-950">
          Odottaa korjauksia
        </span>
      )}
      {details}
    </button>
  );
};

export default StudentProjectListItem;
