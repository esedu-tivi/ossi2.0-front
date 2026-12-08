// The internship diary (työpäiväkirja). A workday is a worktime entry of the internship;
// the student writes it with CREATE_WORKTIME_ENTRY (internshipId) and reads the workdays
// with GET_WORKTIME_ENTRIES (internshipId). The job supervisor sees their students'
// internships and comments on the workdays.
import { gql } from '@apollo/client';

const COMMENT_FIELDS = `
  id
  content
  createdAt
  updatedAt
  author {
    id
    firstName
    lastName
  }
`;

const INTERNSHIP_FIELDS = `
  id
  startDate
  endDate
  info
  student { id firstName lastName }
  teacher { id firstName lastName email }
  workplace { id name }
  qualificationUnit { id name }
  totalMinutes
  workdayCount
  lastEntryAt
`;

export const SUPERVISOR_INTERNSHIPS = gql`
  query SupervisorInternships {
    supervisorInternships {
      status
      success
      message
      internships {
        ${INTERNSHIP_FIELDS}
      }
    }
  }
`;

export const SUPERVISOR_INTERNSHIP = gql`
  query SupervisorInternship($id: ID!) {
    supervisorInternship(id: $id) {
      status
      success
      message
      internship {
        ${INTERNSHIP_FIELDS}
        entries {
          id
          startDate
          endDate
          description
          durationMinutes
          comments {
            ${COMMENT_FIELDS}
          }
        }
      }
    }
  }
`;

export const CREATE_DIARY_COMMENT = gql`
  mutation CreateDiaryComment($internshipId: ID!, $entryId: ID!, $content: String!) {
    createDiaryComment(internshipId: $internshipId, entryId: $entryId, content: $content) {
      status
      success
      message
      comment {
        ${COMMENT_FIELDS}
      }
    }
  }
`;

export const UPDATE_DIARY_COMMENT = gql`
  mutation UpdateDiaryComment($id: ID!, $content: String!) {
    updateDiaryComment(id: $id, content: $content) {
      status
      success
      message
      comment {
        ${COMMENT_FIELDS}
      }
    }
  }
`;

export const DELETE_DIARY_COMMENT = gql`
  mutation DeleteDiaryComment($id: ID!) {
    deleteDiaryComment(id: $id) {
      status
      success
      message
    }
  }
`;

/** The logged-in student's id, for the worktime queries. */
export const MY_STUDENT_ID = gql`
  query MyStudentId {
    me {
      user {
        ... on Student {
          id
        }
      }
    }
  }
`;
