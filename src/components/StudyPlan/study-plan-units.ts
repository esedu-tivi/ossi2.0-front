// Shared by the study plan's components.

/** A unit of the student's peruste that can be added to the student. */
export interface UnitOption { id: number; name: string; scope?: number | null; isMandatory?: boolean | null; isActive?: boolean | null }

/** After a change, the study plan is read again. */
export const refetchStudyPlan = { refetchQueries: ['StudentStudyPlan'], awaitRefetchQueries: true };

export type ProjectStatus = 'WORKING' | 'RETURNED' | 'ACCEPTED' | 'REJECTED';

export const statusLabel: Record<ProjectStatus, string> = {
  WORKING: 'Työn alla',
  RETURNED: 'Palautettu',
  ACCEPTED: 'Hyväksytty',
  REJECTED: 'Hylätty',
};

export const statusClass: Record<ProjectStatus, string> = {
  WORKING: 'bg-amber-100 text-amber-900',
  RETURNED: 'bg-sky-100 text-sky-900',
  ACCEPTED: 'bg-green-100 text-green-900',
  REJECTED: 'bg-red-100 text-red-900',
};
