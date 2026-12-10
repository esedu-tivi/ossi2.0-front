// A student's vastuuohjaaja and HOKS discussions as the API gives them (graphql/Advising.ts).

export interface PersonName { id: string; firstName: string; lastName: string }

export interface StudentAdvising {
  studentId: string;
  advisor: PersonName | null;
  advisorAssignedAt: string | null;
  inactivityAlertDays: number;
  lastLoginAt: string | null;
  hoksDiscussions: { id: string; date: string; createdAt: string; recordedBy: PersonName | null }[];
  hoksDueAt: string | null;
}

export type AdvisingResponse = { success: boolean; status?: number; message: string | null; advising: StudentAdvising | null } | null | undefined;

export interface Advisee {
  studentId: string;
  firstName: string;
  lastName: string;
  groupName: string | null;
  lastLoginAt: string | null;
  inactivityAlertDays: number;
  inactive: boolean;
  lastHoksDiscussion: string | null;
  hoksDueAt: string | null;
  hoksOverdue: boolean;
}

const DAY = 24 * 60 * 60 * 1000;

/** A day or a time as a Finnish date, e.g. "15.9.2026". */
export const fiDate = (value: string) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value).toLocaleDateString('fi-FI', { timeZone: 'Europe/Helsinki' });

/** Whole days from the time to now. */
export const daysSince = (value: string, now = new Date()) => Math.floor((now.getTime() - new Date(value).getTime()) / DAY);

/** Today in Finland, YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });

export const personName = (person: PersonName) => `${person.firstName} ${person.lastName}`.trim();
