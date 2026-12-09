// A column of the student's project board, in the style of a GitHub project board: a status
// icon, the title and the number of projects, a short description, and the cards below.
// In the board's grid a column spans two rows of a subgrid, so the headers of the columns in
// one row are as high as the highest and the first cards line up, however the descriptions wrap.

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
    className={cn('row-span-2 grid grid-rows-subgrid gap-y-0 rounded-md border bg-sidebar', columnClassName(dropState))}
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
    <div className="flex flex-col">{children}</div>
  </section>
);

export default BoardColumn;
