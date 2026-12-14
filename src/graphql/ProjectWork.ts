import { gql } from '@apollo/client';

/** The projects the students are doing; only a group's students or one project when given. */
export const GET_PROJECT_WORK = gql`
  query ProjectWork($groupId: ID, $projectId: ID) {
    projectWork(groupId: $groupId, projectId: $projectId) {
      success
      message
      work {
        studentId
        firstName
        lastName
        groupId
        groupName
        projectId
        projectName
        projectType
        duration
        status
        startDate
        deadlineDate
        returnedAt
        team {
          id
          members {
            studentId
            firstName
            lastName
          }
        }
      }
    }
  }
`;

export const GET_GROUP_OPTIONS = gql`
  query ProjectWorkGroups {
    studentGroups {
      studentGroups {
        id
        groupId
      }
    }
  }
`;
