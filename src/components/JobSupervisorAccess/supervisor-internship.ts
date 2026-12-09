// The internships a job supervisor sees, and how their dates are shown.

export interface SupervisorInternshipSummary {
  id: string;
  startDate: string | null;
  endDate: string | null;
  info: string | null;
  student: { id: string; firstName: string; lastName: string } | null;
  teacher: { id: string; firstName: string; lastName: string; email: string | null } | null;
  workplace: { id: string; name: string } | null;
  qualificationUnit: { id: string; name: string } | null;
  totalMinutes: number;
  workdayCount: number;
  /** Workdays not approved or rejected yet. */
  unreviewedCount: number;
  lastEntryAt: string | null;
}

export const shortDate = (value: string | null) => (value ? new Date(value).toLocaleDateString('fi-FI') : '');
export const internshipPeriod = (internship: { startDate: string | null; endDate: string | null }) =>
  `${shortDate(internship.startDate)}–${shortDate(internship.endDate)}`;
