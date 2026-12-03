// The status icons of the student's project board, coloured like GitHub's: open (grey),
// in progress (amber), waiting for review (blue), done (purple), to fix (red).
import { CheckCircle2, CircleDashed, CircleDot, Clock, RotateCcw } from 'lucide-react';
import { ProjectStatus } from '../../../types';

const ICON = 'size-4 shrink-0';

export const NotStartedIcon = () => <CircleDashed className={`${ICON} text-muted-foreground`} aria-hidden />;
export const WorkingIcon = () => <CircleDot className={`${ICON} text-amber-600`} aria-hidden />;
export const ReturnedIcon = () => <Clock className={`${ICON} text-blue-600`} aria-hidden />;
export const AcceptedIcon = () => <CheckCircle2 className={`${ICON} text-purple-600 dark:text-purple-400`} aria-hidden />;
export const RejectedIcon = () => <RotateCcw className={`${ICON} text-red-600`} aria-hidden />;

export function StatusIcon({ status }: { status?: ProjectStatus }) {
  switch (status) {
    case ProjectStatus.Working: return <WorkingIcon />;
    case ProjectStatus.Returned: return <ReturnedIcon />;
    case ProjectStatus.Accepted: return <AcceptedIcon />;
    case ProjectStatus.Rejected: return <RejectedIcon />;
    default: return <NotStartedIcon />;
  }
}
