export enum ProjectStatus {
  Unassigned = "UNASSIGNED",
  Working = "WORKING",
  Returned = "RETURNED",
  Accepted = "ACCEPTED",
  Rejected = "REJECTED"
};

/** How a project is done and checked (issue #77). */
export type ProjectType = 'NORMAL' | 'QUICK_TEST' | 'GROUP' | 'TEST' | 'EXTERNAL' | 'DEMO';

export interface TestAccess {
  open: boolean;
  reason: string | null;
  missingProjects: { id: string | number; name: string | null }[];
  missingCompetences: number;
}

export interface BaseProject {
  id: number;
  name: string;
  type?: ProjectType;
  /** Of a test, for the student: whether it is open (#78). */
  testAccess?: TestAccess | null;
  description: string;
  materials: string;
  duration: number;
};

export interface WorktimeEntry {
  id: number;
  startDate: string;
  endDate: string;
  description: string;
};

export interface StudentProject {
  parentProject: BaseProject;
  projectStatus: ProjectStatus;
  projectPlan: string;
  projectReport: string;
  startDate?: string | null;
  /** A deadline set by a teacher. */
  deadlineDate?: string | null;
  worktimeEntries?: WorktimeEntry[];
  teacherComment?: string | null;
  /** When the student last returned the project for review. */
  returnedAt?: string | null;
  /** When a teacher last accepted the project or returned it for corrections. */
  reviewedAt?: string | null;
  reviewedBy?: { firstName: string; lastName: string } | null;
};

export type Student = {
  id: number;
  firstName: string;
  lastName: string;
  groupId: string;
  studyingQualificationTitle: {
    name: string | null;
  };
  studyingQualification: {
    name: string | null
  }
  /** The vastuuohjaaja; in the list of students only. */
  advisor?: { id: string; firstName: string; lastName: string } | null;
  /** A mallioppilas (Mallioppilaat page), not a real student. */
  isSample?: boolean | null;
};

export type Teacher = {
  id: number;
  firstName: string;
  lastName: string;
};

export interface Project {
  id: number;
  name: string;
  includedInQualificationUnitParts: { id: number; name: string }[];
  type?: ProjectType;
  /** Osaamiset linked to the project; 0 is a gap shown to teachers (#66). */
  competenceCount?: number;
}

export interface SortConfig {
  column: string | null;
  order: "asc" | "desc" | null;
}

export interface JobSupervisor {
  id?: string
  firstName: string
  lastName: string
  email: string
  phoneNumber?: string
}

export interface JobSupervisorWithPhoneNumber extends JobSupervisor {
  phoneNumber: string
}

export interface InternshipWithJobSupervisorAndTeacherAndStudent extends Internship {
  jobSupervisor: JobSupervisorWithPhoneNumber
  student: Pick<Student, "id" | "firstName" | "lastName">
  teacher: Teacher
}

export interface Workplace {
  id: string
  name: string
  internships: InternshipWithJobSupervisorAndTeacherAndStudent[]
  jobSupervisors: JobSupervisor[]
}

export interface Part {
  id: number;
  name: string;
}

export interface QualificationUnit {
  id: number;
  name: string;
  parts: Part[];
}

export type QualificationUnitPart = {
  id: number;
  name: string;
  parentQualificationUnit: { name: string };
};

export interface CompetenceRequirement {
  id: string;
  description: string;
}

export interface Internship {
  id: string | number
  startDate: Date | string
  endDate: Date | string
  info: string
  qualificationUnitId: string
  workplaceId: string
  teacherId: string
  studentId: string
  jobSupervisorId: string
}

export interface UnitPart {
  id: number;
  name: string;
  projects: BaseProject[];
};

export interface AssignedProject extends Omit<StudentProject, 'parentProject'> {
  projectId: string
  parentProject: Project
  teacherComment: string
}
