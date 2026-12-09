// The teacher's internship form: its data, checks and the variables of the mutations. Shared
// by the list of a student's internships (adding) and the internship page (editing).
import { ApolloError } from "@apollo/client"
import type { Internship } from "@/types"
import { convertDateForForm } from "@/utils/convertDateForForm"

export interface InternshipData extends Internship {
  workplace: {
    id: string
    name: string
    jobSupervisor: {
      id: string
      firstName: string
      lastName: string
      email: string | null
      phoneNumber: string | null
    } | null
  },
  teacher: {
    id: string
    firstName: string
    lastName: string
  },
  qualificationUnit: {
    id: string,
    name: string
  } | null
}

export interface ParsedInternships extends InternshipData {
  startDate: string
  endDate: string
}

export type InternshipWithoutId = Omit<Internship, "id">

export const initFormData: InternshipWithoutId = {
  startDate: "",
  endDate: "",
  info: "",
  qualificationUnitId: "",
  workplaceId: "",
  teacherId: "",
  studentId: "",
  jobSupervisorId: ""
}

export const supervisorName = (internship: { workplace?: { jobSupervisor?: { firstName: string, lastName: string } | null } | null }) =>
  internship.workplace?.jobSupervisor ? `${internship.workplace.jobSupervisor.firstName} ${internship.workplace.jobSupervisor.lastName}` : ""

export const getInternshipValidationError = (fd: InternshipWithoutId): string | null => {
  if (!fd.qualificationUnitId || !fd.workplaceId || !fd.jobSupervisorId || !fd.startDate || !fd.endDate) {
    return "Täytä pakolliset kentät (tutkinnonosa, työpaikka, työpaikkaohjaaja, aloitus- ja lopetusaika)."
  }

  const workplaceIdNum = Number(fd.workplaceId)
  const jobSupervisorIdNum = Number(fd.jobSupervisorId)
  const qualificationUnitIdNum = fd.qualificationUnitId ? Number(fd.qualificationUnitId) : null
  const studentIdNum = Number(fd.studentId)

  if (!Number.isFinite(workplaceIdNum) || !Number.isFinite(jobSupervisorIdNum) || (fd.qualificationUnitId && !Number.isFinite(qualificationUnitIdNum))) {
    return "Tallennus epäonnistui: työpaikan/ohjaajan/tutkinnonosan ID ei ole numero."
  }

  if (!Number.isFinite(studentIdNum)) {
    return "Tallennus epäonnistui: opiskelijan ID ei ole numero."
  }

  return null
}

export const buildInternshipVars = (fd: InternshipWithoutId): InternshipWithoutId => {
  const qualificationUnitIdNum = fd.qualificationUnitId ? Number(fd.qualificationUnitId) : null

  return {
    ...fd,
    workplaceId: String(Number(fd.workplaceId)),
    jobSupervisorId: String(Number(fd.jobSupervisorId)),
    qualificationUnitId: fd.qualificationUnitId ? String(qualificationUnitIdNum) : "",
    studentId: String(Number(fd.studentId)),
    teacherId: "",
  }
}

export const getMutationErrorMessage = (error: unknown): string => {
  if (error instanceof ApolloError) {
    return error.graphQLErrors?.[0]?.message || error.message || "Tuntematon virhe"
  }

  if (error instanceof Error) {
    return error.message
  }

  return "Tuntematon virhe"
}

/** The form's values of an internship, for editing it. */
export const toFormData = (internship: InternshipData, studentId: string | number): InternshipWithoutId => ({
  info: internship.info || "",
  startDate: convertDateForForm(internship.startDate),
  endDate: convertDateForForm(internship.endDate),
  qualificationUnitId: internship.qualificationUnit?.id || "",
  workplaceId: internship.workplace?.id || "",
  teacherId: "",
  studentId: String(studentId),
  jobSupervisorId: internship.workplace?.jobSupervisor?.id || "",
})

/** The teacher's page of a student's internship. */
export const internshipPath = (studentId: string | number, internshipId: string | number) =>
  `/teacherdashboard/students/${studentId}/internships/${internshipId}`
