// The internship diary (työpäiväkirja). A workday is a worktime entry of the internship;
// the student writes it with CREATE_WORKTIME_ENTRY (internshipId) and reads the workdays
// with GET_WORKTIME_ENTRIES (internshipId). The job supervisor sees their students'
// internships, comments on the workdays and approves or rejects them.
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
    role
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
  unreviewedCount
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
          reviewStatus
          reviewedAt
          reviewedBy {
            id
            firstName
            lastName
          }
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

const WORKDAY_FIELDS = `
  id
  startDate
  endDate
  description
  durationMinutes
  reviewStatus
  reviewedAt
  reviewedBy { id firstName lastName }
  comments {
    ${COMMENT_FIELDS}
  }
`;

/** Approves or rejects a workday, or undoes the decision with a null status. A rejection needs a comment. */
export const REVIEW_WORKDAY = gql`
  mutation ReviewWorkday($internshipId: ID!, $entryId: ID!, $status: WorkdayReviewStatus, $comment: String) {
    reviewWorkday(internshipId: $internshipId, entryId: $entryId, status: $status, comment: $comment) {
      status
      success
      message
      entry {
        ${WORKDAY_FIELDS}
      }
    }
  }
`;

/** Approves the workdays as the student wrote them: those of entryIds still unreviewed. */
export const APPROVE_WORKDAYS = gql`
  mutation ApproveWorkdays($internshipId: ID!, $entryIds: [ID!]!) {
    approveWorkdays(internshipId: $internshipId, entryIds: $entryIds) {
      status
      success
      message
      approved
    }
  }
`;

/** A teacher comments on a workday of a student's internship diary; the student is notified. */
export const CREATE_TEACHER_DIARY_COMMENT = gql`
  mutation CreateTeacherDiaryComment($internshipId: ID!, $entryId: ID!, $content: String!) {
    createTeacherDiaryComment(internshipId: $internshipId, entryId: $entryId, content: $content) {
      status
      success
      message
      comment {
        ${COMMENT_FIELDS}
      }
    }
  }
`;

export const UPDATE_TEACHER_DIARY_COMMENT = gql`
  mutation UpdateTeacherDiaryComment($id: ID!, $content: String!) {
    updateTeacherDiaryComment(id: $id, content: $content) {
      status
      success
      message
      comment {
        ${COMMENT_FIELDS}
      }
    }
  }
`;

export const DELETE_TEACHER_DIARY_COMMENT = gql`
  mutation DeleteTeacherDiaryComment($id: ID!) {
    deleteTeacherDiaryComment(id: $id) {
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
