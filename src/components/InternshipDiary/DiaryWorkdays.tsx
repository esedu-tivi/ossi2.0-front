// The workdays of an internship diary (työpäiväkirja), newest first, each with the job
// supervisor's decision (approved, rejected or waiting) and the comments of the job
// supervisor and the teachers. The student, the teacher and the job supervisor use the same list;
// what each can do comes from the slots.
import type { ReactNode } from 'react';
import { CircleCheck, CircleX, Clock, MessageSquare } from 'lucide-react';
import RichText from '@/components/common/RichText';
import { formatMinutes } from '@/lib/worktime';
import type { DiaryComment, DiaryWorkday } from './diary-types';

/** Approved, rejected or waiting for the job supervisor, and who decided when. */
export function WorkdayReview({ workday }: { workday: DiaryWorkday }) {
  const by = workday.reviewedBy ? `${workday.reviewedBy.firstName} ${workday.reviewedBy.lastName}` : null;
  const when = workday.reviewedAt ? new Date(workday.reviewedAt).toLocaleDateString('fi-FI') : null;
  const who = [by, when].filter(Boolean).join(' ');
  if (workday.reviewStatus === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-900">
        <CircleCheck className="h-3.5 w-3.5" aria-hidden />Hyväksytty{who && <span className="font-normal">({who})</span>}
      </span>
    );
  }
  if (workday.reviewStatus === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-900">
        <CircleX className="h-3.5 w-3.5" aria-hidden />Hylätty{who && <span className="font-normal">({who})</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <Clock className="h-3.5 w-3.5" aria-hidden />Odottaa hyväksyntää
    </span>
  );
}

const weekdayDate = (value: string) =>
  new Date(value).toLocaleDateString('fi-FI', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });
const time = (value: string) => new Date(value).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });
const dateTime = (value: string) =>
  new Date(value).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

interface DiaryWorkdaysProps {
  workdays: DiaryWorkday[];
  emptyText?: string;
  /** E.g. the student's edit and remove buttons. */
  workdayActions?: (workday: DiaryWorkday) => ReactNode;
  /** E.g. the job supervisor's edit and remove buttons of their own comment. */
  commentActions?: (comment: DiaryComment, workday: DiaryWorkday) => ReactNode;
  /** Shown instead of the comment, e.g. while the job supervisor edits it. */
  renderComment?: (comment: DiaryComment, workday: DiaryWorkday) => ReactNode | null;
  /** Under the comments, e.g. the job supervisor's comment form. */
  workdayFooter?: (workday: DiaryWorkday) => ReactNode;
}

export default function DiaryWorkdays({
  workdays, emptyText = 'Ei työpäiviä.', workdayActions, commentActions, renderComment, workdayFooter,
}: DiaryWorkdaysProps) {
  if (workdays.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <ol className="space-y-3" aria-label="Työpäivät">
      {workdays.map(workday => (
        <li key={workday.id} className="rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold capitalize">{weekdayDate(workday.startDate)}</h3>
              <WorkdayReview workday={workday} />
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="tabular-nums">{time(workday.startDate)}–{time(workday.endDate)}</span>
              <span aria-hidden>·</span>
              <span className="tabular-nums">{formatMinutes(workday.durationMinutes)}</span>
              {workdayActions?.(workday)}
            </div>
          </div>
          <RichText text={workday.description} className="mt-2" />

          {(workday.comments?.length ?? 0) > 0 && (
            <ul className="mt-3 space-y-2" aria-label="Kommentit">
              {workday.comments!.map(comment => (
                <li key={comment.id} className="rounded-md bg-muted p-3 text-sm">
                  {renderComment?.(comment, workday) ?? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-medium">
                          <MessageSquare className="h-4 w-4" aria-hidden />
                          {comment.author ? `${comment.author.firstName} ${comment.author.lastName}` : 'Poistettu käyttäjä'}
                          {comment.author?.role && (
                            <span className="font-normal text-muted-foreground">
                              {comment.author.role === 'TEACHER' ? 'opettaja' : 'työpaikkaohjaaja'}
                            </span>
                          )}
                          <span className="font-normal text-muted-foreground">
                            {dateTime(comment.createdAt)}
                            {comment.updatedAt !== comment.createdAt && ' (muokattu)'}
                          </span>
                        </p>
                        {commentActions?.(comment, workday)}
                      </div>
                      <RichText text={comment.content} className="mt-1" />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {workdayFooter?.(workday)}
        </li>
      ))}
    </ol>
  );
}

/** Hours and workdays in total, and how many the job supervisor has approved. */
export function DiarySummary({ workdays }: { workdays: DiaryWorkday[] }) {
  const minutes = workdays.reduce((sum, workday) => sum + workday.durationMinutes, 0);
  const count = (status: DiaryWorkday['reviewStatus']) => workdays.filter(workday => (workday.reviewStatus ?? null) === status).length;
  const rejected = count('REJECTED');
  return (
    <p className="text-sm text-muted-foreground">
      Työpäiviä <strong className="text-foreground">{workdays.length}</strong>
      {' · '}Yhteensä <strong className="text-foreground">{formatMinutes(minutes)}</strong>
      {workdays.length > 0 && (
        <>
          {' · '}Hyväksytty <strong className="text-foreground">{count('APPROVED')}</strong>
          {' · '}Odottaa <strong className="text-foreground">{count(null)}</strong>
          {rejected > 0 && <>{' · '}Hylätty <strong className="text-foreground">{rejected}</strong></>}
        </>
      )}
    </p>
  );
}
