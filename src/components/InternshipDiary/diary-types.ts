// The internship diary (työpäiväkirja) as the student, the teacher and the job supervisor see it.

export interface DiaryComment {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  /** role: who wrote the comment, the job supervisor or a teacher. */
  author: { id: string; firstName: string; lastName: string; role?: 'JOB_SUPERVISOR' | 'TEACHER' | null } | null;
}

/** The job supervisor's decision on a workday; null = not reviewed yet. */
export type WorkdayReviewStatus = 'APPROVED' | 'REJECTED';

/** A workday: a worktime entry of the internship; the description is the diary text (HTML). */
export interface DiaryWorkday {
  id: string;
  startDate: string;
  endDate: string;
  description: string | null;
  durationMinutes: number;
  comments?: DiaryComment[] | null;
  reviewStatus?: WorkdayReviewStatus | null;
  reviewedAt?: string | null;
  reviewedBy?: { id: string; firstName: string; lastName: string } | null;
}

/** The student cannot change or remove a workday the job supervisor has approved. */
export const isWorkdayLocked = (workday: { reviewStatus?: WorkdayReviewStatus | null }) => workday.reviewStatus === 'APPROVED';
