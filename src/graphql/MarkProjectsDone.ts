import { gql } from '@apollo/client';

// A teacher marks projects a student has done before (e.g. in the old OSSI) done.
export const MARK_STUDENT_PROJECTS_DONE = gql`
  mutation MarkStudentProjectsDone($studentId: ID!, $projectIds: [ID!]!, $note: String, $acknowledgeCompetences: Boolean) {
    markStudentProjectsDone(studentId: $studentId, projectIds: $projectIds, note: $note, acknowledgeCompetences: $acknowledgeCompetences) {
      success
      status
      message
      marked
      alreadyDone
      acknowledged
    }
  }
`;
