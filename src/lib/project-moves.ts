// Moving a project between the columns of the student's front page (issue #44). Each move
// is a shortcut to the same action as a button in the project dialog.
import { cn } from '@/lib/utils';
import { ProjectStatus, type ProjectType } from '@/types';

export type ProjectColumn = 'available' | 'working' | 'returned' | 'accepted';

export type ProjectMove = 'assign' | 'return' | 'cancelReturn' | 'cancelSelection';

export const PROJECT_COLUMNS: ProjectColumn[] = ['available', 'working', 'returned', 'accepted'];

/** The action of moving a project from one column to another, or null when not allowed. */
export function projectMove(from: ProjectColumn, to: ProjectColumn, status?: ProjectStatus, type?: ProjectType): ProjectMove | null {
  if (from === 'available' && to === 'working') return 'assign';
  // A quick test or a test is answered, not returned with a report (#77, #78).
  if (from === 'working' && to === 'returned') return type === 'QUICK_TEST' || type === 'TEST' ? null : 'return';
  if (from === 'returned' && to === 'working' && status === ProjectStatus.Returned) return 'cancelReturn';
  // Only a project at work can be cancelled (the backend allows nothing else).
  // A started group work is not left alone (#79): a teacher moves the student.
  if (from === 'working' && to === 'available' && status === ProjectStatus.Working && type !== 'GROUP') return 'cancelSelection';
  return null;
}

/** The columns a project can be dropped on. */
export const allowedColumns = (from: ProjectColumn, status?: ProjectStatus, type?: ProjectType) =>
  PROJECT_COLUMNS.filter(to => projectMove(from, to, status, type) !== null);

/** While a project is dragged: the column accepts it, or does not. */
export type DropState = 'allowed' | 'blocked' | null;

/** A column is highlighted when the dragged project can be dropped on it, and dimmed when not. */
export const columnClassName = (dropState: DropState | undefined) => cn(
  'min-h-[240px] gap-0 transition-opacity',
  dropState === 'allowed' && 'ring-2 ring-primary ring-offset-2',
  dropState === 'blocked' && 'opacity-50',
);
