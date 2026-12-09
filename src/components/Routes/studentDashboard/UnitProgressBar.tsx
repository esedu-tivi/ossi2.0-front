// The progress bar of a unit card on the project board (see lib/unit-progress.ts).
import { cn } from '@/lib/utils';
import type { UnitProgress } from '@/lib/unit-progress';

/** The progress bar of a unit card of a unit card, with the percentage and the accepted projects. */
export function UnitProgressBar({ unitName, progress, className }: { unitName: string; progress: UnitProgress; className?: string }) {
  if (progress.total === 0) return null;
  return (
    <span className={cn('block space-y-1', className)}>
      <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{progress.accepted}/{progress.total} {progress.total === 1 ? 'projekti' : 'projektia'} hyväksytty</span>
        <span className="font-medium tabular-nums text-foreground">{progress.percent} %</span>
      </span>
      <span
        role="progressbar"
        aria-label={`${unitName}: edistyminen`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className="block h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <span
          className={cn('block h-full rounded-full transition-[width]', progress.done ? 'bg-purple-600 dark:bg-purple-400' : 'bg-primary')}
          style={{ width: `${progress.percent}%` }}
        />
      </span>
    </span>
  );
}
