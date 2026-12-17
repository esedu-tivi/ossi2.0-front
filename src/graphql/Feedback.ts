// Palaute: feedback and bug reports; admins make GitHub issues of them.
import { gql } from '@apollo/client';

const FIELDS = `
  id
  kind
  title
  description
  pagePath
  userAgent
  status
  issueNumber
  issueUrl
  handledAt
  createdAt
`;

const ADMIN_FIELDS = `
  ${FIELDS}
  sender { id firstName lastName scope }
  handledBy { id firstName lastName }
`;

export const SEND_FEEDBACK = gql`
  mutation SendFeedback($feedback: FeedbackInput!) {
    sendFeedback(feedback: $feedback) {
      success
      message
      feedback { ${FIELDS} }
    }
  }
`;

export const GET_MY_FEEDBACK = gql`
  query MyFeedback {
    myFeedback {
      success
      message
      feedback { ${FIELDS} }
    }
  }
`;

export const GET_FEEDBACK = gql`
  query Feedback {
    feedback {
      success
      message
      repo
      githubConfigured
      feedback { ${ADMIN_FIELDS} }
    }
  }
`;

export const CREATE_FEEDBACK_ISSUE = gql`
  mutation CreateFeedbackIssue($id: ID!, $title: String!, $body: String!) {
    createFeedbackIssue(id: $id, title: $title, body: $body) {
      success
      message
      feedback { ${ADMIN_FIELDS} }
    }
  }
`;

export const CLOSE_FEEDBACK = gql`
  mutation CloseFeedback($id: ID!, $issueUrl: String) {
    closeFeedback(id: $id, issueUrl: $issueUrl) {
      success
      message
      feedback { ${ADMIN_FIELDS} }
    }
  }
`;

export const REOPEN_FEEDBACK = gql`
  mutation ReopenFeedback($id: ID!) {
    reopenFeedback(id: $id) {
      success
      message
      feedback { ${ADMIN_FIELDS} }
    }
  }
`;
