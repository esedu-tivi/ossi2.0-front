import { gql } from '@apollo/client';

/** A student and their projects, for reviewing one of them. */
export const GET_PROJECT_REVIEW = gql`
  query ProjectReview($studentId: ID!) {
    student(id: $studentId) {
      student {
        id
        firstName
        lastName
        groupId
      }
    }
    assignedStudentProjects(studentId: $studentId) {
      success
      assignedProjects {
        projectId
        projectStatus
        startDate
        projectPlan
        projectReport
        teacherComment
        returnedAt
        reviewedAt
        reviewedBy {
          firstName
          lastName
        }
        parentProject {
          id
          name
          type
          duration
          includedInQualificationUnitParts {
            id
            name
          }
        }
        worktimeEntries {
          id
          startDate
          endDate
          description
        }
      }
    }
  }
`;

/** A teacher accepts a returned project or returns it for corrections; the student is notified. */
export const CHANGE_PROJECT_STATUS = gql`
  mutation ChangeProjectStatus($projectId: ID!, $studentId: ID!, $status: ProjectStatus!, $teacherComment: String) {
    changeProjectStatus(id: $projectId, studentId: $studentId, status: $status, teacherComment: $teacherComment) {
      success
      message
    }
  }
`;
