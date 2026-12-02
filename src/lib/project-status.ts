import { ProjectStatus } from '@/types';

/** The student can change the project and its worktime: at work, or returned for corrections. */
export const isEditableStatus = (status: ProjectStatus | undefined) =>
  status === ProjectStatus.Working || status === ProjectStatus.Rejected;
