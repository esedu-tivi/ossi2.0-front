// A column of the student's project board, in the style of a GitHub project board: a status
// icon, the title and the number of projects, a short description, and the cards below.

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { columnClassName, type DropState } from '@/lib/project-moves';

interface BoardColumnProps {
  title: string;
  icon: ReactNode;
  /** The number of projects; none for a column without a count. */
  count?: number;
  description: string;
  dropState?: DropState;
  children: ReactNode;
}

const BoardColumn = ({ title, icon, count, description, dropState, children }: BoardColumnProps) => (
  <section
    aria-label={title}
    className={cn('flex flex-col rounded-md border bg-sidebar', columnClassName(dropState))}
  >
    <header className="px-3 pt-3 pb-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
        {count !== undefined && (
          <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{count}</span>
        )}
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
    </header>
    {children}
  </section>
);

export default BoardColumn;
