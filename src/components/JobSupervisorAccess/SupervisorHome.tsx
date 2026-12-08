// The job supervisor's front page. Shows whose session it is and until when; the
// internships, worktime and diary come here next.
import { useEffect } from 'react';
import { useQuery } from '@apollo/client';
import { Navigate, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { JOB_SUPERVISOR_SESSION } from '@/graphql/JobSupervisorAccess';
import { SUPERVISOR_LOGIN, clearSupervisorSession, getSupervisorToken } from './supervisor-session';

const ENDED = 'Kirjautumisesi on päättynyt. Pyydä uusi koodi sähköpostiisi.';

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function SupervisorHome() {
  const navigate = useNavigate();
  const hasToken = getSupervisorToken() !== null;
  const { data, loading, error } = useQuery(JOB_SUPERVISOR_SESSION, { skip: !hasToken, fetchPolicy: 'network-only' });
  const response = data?.jobSupervisorSession;
  // A GraphQL error, e.g. an expired token, ends the session too; a network error does not.
  const ended = (response && !response.success) || (error && !error.networkError);

  useEffect(() => {
    if (ended) {
      clearSupervisorSession();
      navigate(SUPERVISOR_LOGIN, { replace: true, state: { notice: ENDED } });
    }
  }, [ended, navigate]);

  if (!hasToken) return <Navigate to={SUPERVISOR_LOGIN} replace />;
  if (loading || ended) return <p className="text-muted-foreground">Ladataan…</p>;
  if (error) return <p role="alert">Yhteys OSSIin ei toimi. Yritä hetken päästä uudelleen.</p>;

  const session = response.session;

  const logout = () => {
    clearSupervisorSession();
    navigate(SUPERVISOR_LOGIN, { replace: true });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hei {session.firstName} {session.lastName}</CardTitle>
        <CardDescription>
          Kirjautumisesi on voimassa {formatDateTime(session.expiresAt)} asti. Sen jälkeen voit pyytää uuden koodin sähköpostiisi.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p>Ohjaamiesi opiskelijoiden harjoittelujaksot, työajat ja työpäiväkirjat tulevat näkyviin tähän.</p>
        <Button variant="outline" onClick={logout}>
          <LogOut />
          Kirjaudu ulos
        </Button>
      </CardContent>
    </Card>
  );
}
