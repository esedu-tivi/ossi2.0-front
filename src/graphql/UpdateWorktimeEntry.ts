import { gql } from '@apollo/client';

/** Changes the times and description of an entry; its project or internship stays. */
export const UPDATE_WORKTIME_ENTRY = gql`
  mutation UpdateWorktimeEntry($id: ID!, $entry: StudentWorktimeInput!) {
    updateWorktimeEntry(id: $id, entry: $entry) {
      message
      status
      success
    }
  }
`;
