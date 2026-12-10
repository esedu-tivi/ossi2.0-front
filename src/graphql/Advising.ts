import { gql } from '@apollo/client';

// A student's vastuuohjaaja, latest login, absence limit and HOKS discussions.
const ADVISING_FIELDS = `
  studentId
  advisor { id firstName lastName }
  advisorAssignedAt
  inactivityAlertDays
  lastLoginAt
  hoksDiscussions { id date createdAt recordedBy { id firstName lastName } }
  hoksDueAt
`;

const ADVISING_RESPONSE = `
  success
  status
  message
  advising { ${ADVISING_FIELDS} }
`;

export const GET_STUDENT_ADVISING = gql`
  query StudentAdvising($studentId: ID!) {
    studentAdvising(studentId: $studentId) { ${ADVISING_RESPONSE} }
  }
`;

export const GET_MY_ADVISEES = gql`
  query MyAdvisees {
    myAdvisees {
      success
      message
      advisees {
        studentId
        firstName
        lastName
        groupName
        lastLoginAt
        inactivityAlertDays
        inactive
        lastHoksDiscussion
        hoksDueAt
        hoksOverdue
      }
    }
  }
`;

export const SET_STUDENT_ADVISOR = gql`
  mutation SetStudentAdvisor($studentId: ID!, $advisorId: ID) {
    setStudentAdvisor(studentId: $studentId, advisorId: $advisorId) { ${ADVISING_RESPONSE} }
  }
`;

export const SET_GROUP_ADVISOR = gql`
  mutation SetGroupAdvisor($groupId: ID!, $advisorId: ID) {
    setGroupAdvisor(groupId: $groupId, advisorId: $advisorId) { success status message changed students }
  }
`;

export const SET_INACTIVITY_ALERT_DAYS = gql`
  mutation SetInactivityAlertDays($studentId: ID!, $days: Int!) {
    setInactivityAlertDays(studentId: $studentId, days: $days) { ${ADVISING_RESPONSE} }
  }
`;

export const ADD_HOKS_DISCUSSION = gql`
  mutation AddHoksDiscussion($studentId: ID!, $date: String!) {
    addHoksDiscussion(studentId: $studentId, date: $date) { ${ADVISING_RESPONSE} }
  }
`;

export const REMOVE_HOKS_DISCUSSION = gql`
  mutation RemoveHoksDiscussion($studentId: ID!, $discussionId: ID!) {
    removeHoksDiscussion(studentId: $studentId, discussionId: $discussionId) { ${ADVISING_RESPONSE} }
  }
`;

export const GET_ADVISOR_OPTIONS = gql`
  query AdvisorOptions {
    teacherProfiles {
      success
      profiles { userId firstName lastName teacherRole }
    }
    studentGroups {
      studentGroups { id groupId studentCount }
    }
  }
`;
