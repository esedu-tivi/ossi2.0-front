// The actions of a table row. On a wide screen they are buttons; on a narrow one they are
// behind a "⋯" menu, with the row's details that the narrow table does not show, so the
// table fits the screen without scrolling sideways.
import type { ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface RowAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  destructive?: boolean;
  /** The button shows only its icon until a very wide screen (the label is its tooltip). */
  iconOnly?: boolean;
  /** Only in the narrow screen's menu: on a wide screen a column of the table does it. */
  wideHidden?: boolean;
}

export interface RowDetail {
  label: string;
  value: ReactNode;
}

/** Hides a column on a narrow screen; its value is then in the row's menu. */
export const WIDE_ONLY = 'hidden md:table-cell';

interface RowActionsProps {
  actions: (RowAction | false | null | undefined)[];
  /** Shown in the menu on a narrow screen: the columns hidden there. */
  details?: RowDetail[];
  /** The row's name, for the menu button's label. */
  name?: string;
}

const RowActions = ({ actions, details = [], name }: RowActionsProps) => {
  const shown = actions.filter((a): a is RowAction => Boolean(a));
  const visibleDetails = details.filter(d => d.value !== null && d.value !== undefined && d.value !== '');

  return (
    <>
      {/* On one line: the column widens to fit the buttons instead of stacking them. */}
      <div className="hidden w-max flex-nowrap gap-1 md:flex">
        {shown.filter(action => !action.wideHidden).map(action => (
          <Button
            key={action.label}
            variant="outline"
            size="sm"
            title={action.label}
            aria-label={action.label}
            className={cn(action.destructive && 'text-destructive hover:text-destructive')}
            onClick={action.onClick}
          >
            {action.icon}
            <span className={action.iconOnly ? 'hidden 2xl:inline' : undefined}>{action.label}</span>
          </Button>
        ))}
      </div>
      {(shown.length > 0 || visibleDetails.length > 0) && (
        <div className="md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label={name ? `Lisää: ${name}` : 'Lisää'}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-w-72">
              {visibleDetails.map(detail => (
                <DropdownMenuLabel key={detail.label} className="font-normal">
                  <span className="block text-xs text-muted-foreground">{detail.label}</span>
                  <span className="block whitespace-normal">{detail.value}</span>
                </DropdownMenuLabel>
              ))}
              {visibleDetails.length > 0 && shown.length > 0 && <DropdownMenuSeparator />}
              {shown.map(action => (
                <DropdownMenuItem key={action.label} variant={action.destructive ? 'destructive' : 'default'} onSelect={action.onClick}>
                  {action.icon}
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </>
  );
};

export default RowActions;
