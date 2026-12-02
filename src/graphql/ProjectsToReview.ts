import { gql } from '@apollo/client';

/** Teacher: returned projects of the teacher's students, oldest return first. */
export const GET_PROJECTS_TO_REVIEW = gql`
  query ProjectsToReview {
    projectsToReview {
      success
      message
      projects {
        student {
          id
          firstName
          lastName
          groupName
        }
        project {
          id
          name
        }
        themes {
          id
          name
        }
        returnedAt
        worktimeMinutes
      }
    }
  }
`;
