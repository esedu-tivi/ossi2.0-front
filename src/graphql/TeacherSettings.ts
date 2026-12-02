import { gql } from '@apollo/client';

/** The logged-in user's id. */
export const GET_MY_ID = gql`
  query MyId {
    me {
      user {
        id
      }
    }
  }
`;

/** What a teacher follows, and everything there is to follow. */
export const GET_TEACHER_SETTINGS = gql`
  query TeacherSettings($teacherId: ID!) {
    assignedStudentGroups(teacherId: $teacherId) {
      studentGroups {
        id
        groupId
      }
    }
    assignedTeachingProjects(teacherId: $teacherId) {
      assignedProjects {
        id
      }
    }
    assignedTags(teacherId: $teacherId) {
      tags {
        id
      }
    }
    studentGroups {
      studentGroups {
        id
        groupId
        studentCount
      }
    }
    projects {
      projects {
        id
        name
        isActive
        tags {
          id
        }
      }
    }
    projectTags {
      projectTags {
        id
        name
      }
    }
  }
`;

export const UPDATE_STUDENT_GROUP_ASSIGNS = gql`
  mutation UpdateStudentGroupAssigns($userId: ID!, $assignGroupIds: [ID!]!, $unassignGroupIds: [ID!]!) {
    updateStudentGroupAssigns(userId: $userId, assignGroupIds: $assignGroupIds, unassignGroupIds: $unassignGroupIds) {
      success
      message
    }
  }
`;

export const UPDATE_TEACHING_PROJECT_ASSIGNS = gql`
  mutation UpdateTeachingProjectAssigns($userId: ID!, $assignProjectIds: [ID!]!, $unassignProjectIds: [ID!]!) {
    updateTeachingProjectAssigns(userId: $userId, assignProjectIds: $assignProjectIds, unassignProjectIds: $unassignProjectIds) {
      success
      message
    }
  }
`;
