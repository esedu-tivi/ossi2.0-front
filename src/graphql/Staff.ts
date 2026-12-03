import { gql } from '@apollo/client';

/** The logged-in teacher's role. */
export const GET_MY_ROLE = gql`
  query MyRole {
    me {
      user {
        id
        ... on Teacher {
          role
        }
      }
    }
  }
`;

const STAFF_FIELDS = `
  id
  firstName
  lastName
  email
  role
  archived
`;

/** Admin: teachers with their roles; archived for the rejected. */
export const GET_STAFF = gql`
  query Staff($role: TeacherRole, $archived: Boolean) {
    staff(role: $role, archived: $archived) {
      success
      message
      staff {${STAFF_FIELDS}}
    }
  }
`;

export const SET_TEACHER_ROLE = gql`
  mutation SetTeacherRole($teacherId: ID!, $role: TeacherRole!) {
    setTeacherRole(teacherId: $teacherId, role: $role) {
      success
      message
      staff {${STAFF_FIELDS}}
    }
  }
`;

export const ARCHIVE_TEACHER = gql`
  mutation ArchiveTeacher($teacherId: ID!) {
    archiveTeacher(teacherId: $teacherId) {
      success
      message
    }
  }
`;

export const RESTORE_TEACHER = gql`
  mutation RestoreTeacher($teacherId: ID!) {
    restoreTeacher(teacherId: $teacherId) {
      success
      message
    }
  }
`;
