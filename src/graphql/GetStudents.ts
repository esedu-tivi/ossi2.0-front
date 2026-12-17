import { gql } from '@apollo/client';

export const GET_STUDENTS = gql`
  query GetStudents {
    students {
      status
      success
      message
      students {
        id
        firstName
        lastName
        groupId
        isSample
        studyingQualification {
          id
          name
        }
        studyingQualificationTitle {
          id
          name
        }
        advisor {
          id
          firstName
          lastName
        }
      }
    }
  }
`;
