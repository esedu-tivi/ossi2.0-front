// What a project card on the student's board tells besides the name: for a project at work
// its schedule and logged worktime, for one to fix the review and the start of the feedback,
// for a returned one how long it has waited, for an accepted one when.

import { CalendarClock, Clock } from 'lucide-react';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';
import { cn } from '@/lib/utils';
import { formatMinutes } from '@/lib/worktime';
import { loggedMinutes, projectSchedule, shortDate } from '@/lib/project-schedule';
import { daysAgo } from '@/lib/worktime';
import { ProjectStatus, type StudentProject } from '../../../types';

/** The feedback as plain text, for a one-line preview. */
const plainText = (html: string | null | undefined) =>
  (html ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function Target({ project }: { project: StudentProject }) {
  const { holidays } = useSchoolHolidays();
  const schedule = projectSchedule({ ...project, duration: project.parentProject.duration }, new Date(), holidays);
  const { target, daysLeft, state, isDeadline, daysUsed, duration } = schedule;
  if (!target || daysLeft === null) {
    return project.startDate ? <span>Aloitettu {shortDate(project.startDate)}</span> : null;
  }
  const label = isDeadline ? 'Deadline' : 'Tavoite';
  const when = daysLeft < 0
    ? `myöhässä ${-daysLeft} pv`
    : daysLeft === 0 ? 'tänään' : daysLeft === 1 ? 'huomenna' : shortDate(target);
  return (
    <span
      className={cn('inline-flex items-center gap-1', state === 'late' && 'font-medium text-red-700', state === 'soon' && 'font-medium text-amber-800')}
      title={`${label} ${target.toLocaleDateString('fi-FI')}${isDeadline ? ' (opettajan asettama)' : ` (arvioitu kesto ${duration} koulupäivää aloituksesta)`}`}
    >
      <CalendarClock className="size-3 shrink-0" />
      {duration > 0 && !isDeadline && <>päivä {Math.min(daysUsed, 99)}/{duration} · </>}
      {label} {when}
    </span>
  );
}

const ProjectCardDetails = ({ project }: { project: StudentProject }) => {
  const minutes = loggedMinutes(project.worktimeEntries);

  if (project.projectStatus === ProjectStatus.Returned) {
    return project.returnedAt ? (
      <span className="mt-1.5 block text-xs text-muted-foreground">
        Palautettu {shortDate(project.returnedAt)} · odottaa arviointia ({daysAgo(new Date(project.returnedAt))})
      </span>
    ) : null;
  }
  if (project.projectStatus === ProjectStatus.Accepted) {
    return (
      <span className="mt-1.5 block text-xs text-muted-foreground">
        {project.reviewedAt ? `Hyväksytty ${shortDate(project.reviewedAt)}` : 'Hyväksytty'}
        {minutes > 0 && ` · työaikaa ${formatMinutes(minutes)}`}
      </span>
    );
  }

  const feedback = project.projectStatus === ProjectStatus.Rejected ? plainText(project.teacherComment) : '';
  return (
    <span className="mt-1.5 block space-y-0.5 text-xs text-muted-foreground">
      {project.projectStatus === ProjectStatus.Rejected && project.reviewedAt && (
        <span className="block">Palautettu korjattavaksi {shortDate(project.reviewedAt)}</span>
      )}
      {feedback && <span className="block truncate italic" title={feedback}>”{feedback}”</span>}
      <span className="flex flex-wrap gap-x-2">
        <Target project={project} />
        {minutes > 0 && <span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatMinutes(minutes)}</span>}
      </span>
    </span>
  );
};

export default ProjectCardDetails;
