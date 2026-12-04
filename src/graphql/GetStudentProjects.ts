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
          assignedQualificationUnits {
            name
            parts {
              id
              name
              projects {
                id
                name
                type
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
