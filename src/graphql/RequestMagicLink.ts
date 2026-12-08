import { gql } from '@apollo/client';

/** A teacher sends a job supervisor a one-time login link (valid 7 days). */
export const REQUEST_MAGIC_LINK = gql`
  mutation RequestMagicLink($email: String!) {
    requestMagicLink(email: $email) {
      ok
      message
    }
  }
`;
