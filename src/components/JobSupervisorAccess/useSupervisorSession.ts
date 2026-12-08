// The job supervisor's session on their pages: without one, or when the server says it has
// ended (expired or revoked), the token is cleared and the supervisor asked for a new code.
import { useCallback, useEffect } from 'react';
import { useQuery } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { JOB_SUPERVISOR_SESSION } from '@/graphql/JobSupervisorAccess';
import { SUPERVISOR_LOGIN, clearSupervisorSession, getSupervisorToken } from './supervisor-session';

export const SESSION_ENDED = 'Kirjautumisesi on päättynyt. Pyydä uusi koodi sähköpostiisi.';

export interface SupervisorSession {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  expiresAt: string;
}

export function useSupervisorSession() {
  const navigate = useNavigate();
  const hasToken = getSupervisorToken() !== null;
  const { data, loading, error } = useQuery(JOB_SUPERVISOR_SESSION, { skip: !hasToken, fetchPolicy: 'network-only' });
  const response = data?.jobSupervisorSession;
  // A GraphQL error, e.g. an expired token, ends the session too; a network error does not.
  const ended = !hasToken || (response && !response.success) || (error && !error.networkError);

  /** Ends the session here, e.g. when another query answers 401. */
  const endSession = useCallback((notice?: string) => {
    clearSupervisorSession();
    navigate(SUPERVISOR_LOGIN, { replace: true, state: notice ? { notice } : undefined });
  }, [navigate]);

  useEffect(() => {
    if (ended) endSession(hasToken ? SESSION_ENDED : undefined);
  }, [ended, hasToken, endSession]);

  return {
    session: (ended ? null : response?.session ?? null) as SupervisorSession | null,
    loading: !ended && loading,
    /** The server could not be reached. */
    connectionError: !ended && !!error?.networkError,
    endSession,
  };
}
