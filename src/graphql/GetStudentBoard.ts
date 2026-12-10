import { gql } from '@apollo/client';

// A student's project board for a teacher: the same units, themes and projects the student sees.
export const GET_STUDENT_BOARD = gql`
  query StudentBoard($studentId: ID!) {
    student(id: $studentId) {
      success
      student {
        id
        firstName
        lastName
        assignedProjects {
          projectId
          projectStatus
          startDate
          deadlineDate
          teacherComment
          returnedAt
          reviewedAt
          parentProject {
            id
            name
            type
            duration
          }
          worktimeEntries {
            id
            startDate
            endDate
          }
        }
        # The units done by their osaamiset: they are in the "Valmiit" column.
        completedQualificationUnitIds
        assignedQualificationUnits {
          id
          name
          parts {
            id
            name
            projects {
              id
              name
              type
              duration
              testAccess {
                open
                reason
              }
            }
          }
        }
      }
    }
  }
`;
