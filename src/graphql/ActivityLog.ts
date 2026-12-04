import { gql } from '@apollo/client';

// The activity log (#87, ossi-api #93).
export const GET_ACTIVITY_LOG = gql`
  query ActivityLog($studentId: ID, $action: String, $projectId: ID, $partId: ID, $from: DateTime, $to: DateTime, $page: Int, $pageSize: Int) {
    activityLog(studentId: $studentId, action: $action, projectId: $projectId, partId: $partId, from: $from, to: $to, page: $page, pageSize: $pageSize) {
      success
      status
      message
      total
      page
      pageSize
      entries {
        id
        createdAt
        action
        details
        user { id firstName lastName scope }
        subject { id firstName lastName scope }
        project { id name }
        part { id name }
      }
    }
  }
`;

export const LOG_VIEW = gql`
  mutation LogView($action: String!, $projectId: ID, $partId: ID, $studentId: ID) {
    logView(action: $action, projectId: $projectId, partId: $partId, studentId: $studentId) {
      success
      logged
    }
  }
`;
