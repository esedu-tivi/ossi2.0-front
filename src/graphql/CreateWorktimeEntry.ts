import { gql } from '@apollo/client';

export const CREATE_WORKTIME_ENTRY = gql`
  mutation CreateWorktimeEntry($studentId: ID!, $projectId: ID, $internshipId: ID, $entry: StudentWorktimeInput) {
    createWorktimeEntry(studentId: $studentId, projectId: $projectId, internshipId: $internshipId, entry: $entry) {
      message
      status
      success
    }
  }
`;