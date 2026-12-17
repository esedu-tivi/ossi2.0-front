// Mallioppilaat: sample students whose view staff open to show OSSI.
import { gql } from '@apollo/client';

export const GET_SAMPLE_STUDENTS = gql`
  query SampleStudents {
    sampleStudents {
      success
      message
      students {
        id
        firstName
        lastName
        titleName
        groupName
        unitCount
        projectCount
        returnedCount
        acceptedCount
      }
    }
  }
`;

export const OPEN_SAMPLE_STUDENT = gql`
  mutation OpenSampleStudent($id: ID!) {
    openSampleStudent(id: $id) {
      success
      message
      token
      email
      firstName
      lastName
    }
  }
`;

export const RESET_SAMPLE_STUDENT = gql`
  mutation ResetSampleStudent($id: ID!) {
    resetSampleStudent(id: $id) {
      success
      message
    }
  }
`;
