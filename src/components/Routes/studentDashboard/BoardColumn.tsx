// A column of the student's project board, in the style of a GitHub project board: a status
// icon, the title and the number of projects, and the cards below. The short description of
// the column is behind an info button beside the title: shown on hover and focus, and on a tap
// on a phone. In the board's grid a column spans two rows of a subgrid, so the headers of the
// columns in one row are as high as the highest and the first cards line up. Its one column
// is minmax(0, 1fr) and its content min-w-0, so a long word or link in a card (cut short with
// an ellipsis) cannot make the cards wider than the column.

import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { columnClassName, type DropState } from '@/lib/project-moves';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface BoardColumnProps {
  title: string;
  icon: ReactNode;
  /** The number of projects; none for a column without a count. */
  count?: number;
  description: string;
  dropState?: DropState;
  children: ReactNode;
}

/** The column's description behind an info button. */
function ColumnHelp({ title, description }: { title: string; description: string }) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`Ohje: ${title}`}
            // A tap opens it too; a tooltip alone opens only on hover and focus.
            onClick={() => setOpen(prev => !prev)}
            className="rounded-full p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Info className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-64">{description}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const BoardColumn = ({ title, icon, count, description, dropState, children }: BoardColumnProps) => (
  <section
    aria-label={title}
    className={cn('row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid gap-y-0 rounded-md border bg-sidebar', columnClassName(dropState))}
  >
    <header className="px-3 pt-3 pb-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
        {count !== undefined && (
          <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{count}</span>
        )}
        <ColumnHelp title={title} description={description} />
      </h2>
      {/* For screen readers the description stays in the header. */}
      <p className="sr-only">{description}</p>
    </header>
    <div className="flex min-w-0 flex-col">{children}</div>
  </section>
);

export default BoardColumn;
