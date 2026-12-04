import { gql } from '@apollo/client';

// External tasks (issue #80): the key and the results sent by other systems.

export const GET_EXTERNAL_RESULTS = gql`
  query ExternalResults($projectId: ID!) {
    externalResults(projectId: $projectId) {
      success
      message
      keyHint
      keyCreatedAt
      results {
        id
        createdAt
        studentEmail
        studentId
        studentName
        passed
        score
        details
        url
        error
      }
    }
  }
`;

export const CREATE_EXTERNAL_KEY = gql`
  mutation CreateExternalKey($projectId: ID!) {
    createExternalKey(projectId: $projectId) {
      success
      status
      message
      key
      hint
    }
  }
`;
