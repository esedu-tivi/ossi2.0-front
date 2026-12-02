import React from 'react';
import { cn } from '@/lib/utils';
import { BaseProject } from '../../../types';

interface StudentProjectListItemProps {
  project: BaseProject;
  openEditProject: () => void;
  /** Returned for corrections: shown with a tag and a highlight colour. */
  needsCorrections?: boolean;
}

const StudentProjectListItem: React.FC<StudentProjectListItemProps> = ({ project, openEditProject, needsCorrections = false }) => {
  return (
    <button
      onClick={openEditProject}
      className={cn(
        'w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        needsCorrections && 'border-l-4 border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100',
      )}
    >
      <span className="block">{project.name}</span>
      {needsCorrections && (
        <span className="mt-1 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-950">
          Odottaa korjauksia
        </span>
      )}
    </button>
  );
};

export default StudentProjectListItem;
