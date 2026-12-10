import { gql } from "@apollo/client";

export const GET_STUDENT_PROJECTS = gql`
  query Query {
    me {
      user {
        ... on Student {
          id
          firstName
          lastName
          qualificationCompletion
          assignedProjects {
            projectId
            projectPlan
            projectReport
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
              description
            }
            worktimeEntries {
              id
              description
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
                # Whether a test is open to the student, and what is still to do (#78).
                testAccess {
                  open
                  reason
                  missingProjects {
                    id
                    name
                  }
                  missingCompetences
                }
                description
                duration
              }
            }
          }
        }
      }
    }
  }
`
