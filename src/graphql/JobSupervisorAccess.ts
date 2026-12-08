// Job supervisor login (harjoittelujakso). A teacher sends a one-time link; it starts a
// session of at most 7 days. After that the supervisor logs in with a code from email.
import { gql } from '@apollo/client';

export const VERIFY_MAGIC_LINK = gql`
  mutation VerifyMagicLink($id: ID!, $token: String!) {
    verifyMagicLink(id: $id, token: $token) {
      ok
      jwt
      expiresAt
    }
  }
`;

export const REQUEST_JOB_SUPERVISOR_CODE = gql`
  mutation RequestJobSupervisorCode($email: String!) {
    requestJobSupervisorCode(email: $email) {
      ok
    }
  }
`;

export const VERIFY_JOB_SUPERVISOR_CODE = gql`
  mutation VerifyJobSupervisorCode($email: String!, $code: String!) {
    verifyJobSupervisorCode(email: $email, code: $code) {
      ok
      jwt
      expiresAt
    }
  }
`;

export const JOB_SUPERVISOR_SESSION = gql`
  query JobSupervisorSession {
    jobSupervisorSession {
      status
      success
      message
      session {
        id
        firstName
        lastName
        email
        expiresAt
      }
    }
  }
`;

/** A teacher ends the job supervisor's sessions. */
export const REVOKE_JOB_SUPERVISOR_ACCESS = gql`
  mutation RevokeJobSupervisorAccess($jobSupervisorId: ID!) {
    revokeJobSupervisorAccess(jobSupervisorId: $jobSupervisorId) {
      success
      revokedSessions
    }
  }
`;
