// The internship diary (työpäiväkirja) as the student, the teacher and the job supervisor see it.

export interface DiaryComment {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; firstName: string; lastName: string } | null;
}

/** A workday: a worktime entry of the internship; the description is the diary text (HTML). */
export interface DiaryWorkday {
  id: string;
  startDate: string;
  endDate: string;
  description: string | null;
  durationMinutes: number;
  comments?: DiaryComment[] | null;
}
