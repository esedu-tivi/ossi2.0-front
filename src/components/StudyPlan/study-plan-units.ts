// Shared by the study plan's unit editing (UnitEditing.tsx) and the title chooser.

/** A unit of the student's peruste that can be added to the student. */
export interface UnitOption { id: number; name: string; scope?: number | null; isMandatory?: boolean | null; isActive?: boolean | null }

/** After a change, the study plan is read again. */
export const refetchStudyPlan = { refetchQueries: ['StudentStudyPlan'], awaitRefetchQueries: true };
