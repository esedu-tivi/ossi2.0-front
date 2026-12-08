// The job supervisor's front page: whose session it is and until when, and the internships
// of the students they supervise, each opening the student's diary (työpäiväkirja).
import { useEffect } from 'react';
import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LogOut, NotebookPen } from 'lucide-react';
import { SUPERVISOR_INTERNSHIPS } from '@/graphql/InternshipDiary';
import { formatMinutes } from '@/lib/worktime';
import { SUPERVISOR_HOME } from './supervisor-paths';
import { SESSION_ENDED, useSupervisorSession } from './useSupervisorSession';
import { internshipPeriod, shortDate, type SupervisorInternshipSummary } from './supervisor-internship';

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function SupervisorHome() {
  const { session, loading, connectionError, endSession } = useSupervisorSession();
  const { data, loading: internshipsLoading, error } = useQuery(SUPERVISOR_INTERNSHIPS, { skip: !session, fetchPolicy: 'network-only' });
  const response = data?.supervisorInternships;

  useEffect(() => {
    if (response?.status === 401) endSession(SESSION_ENDED);
  }, [response, endSession]);

  if (loading || (!session && !connectionError)) return <p className="text-muted-foreground">Ladataan…</p>;
  if (connectionError || !session) return <p role="alert">Yhteys OSSIin ei toimi. Yritä hetken päästä uudelleen.</p>;

  const internships: SupervisorInternshipSummary[] = response?.internships ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Hei {session.firstName} {session.lastName}</CardTitle>
          <CardDescription>
            Kirjautumisesi on voimassa {formatDateTime(session.expiresAt)} asti. Sen jälkeen voit pyytää uuden koodin sähköpostiisi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => endSession()}>
            <LogOut />
            Kirjaudu ulos
          </Button>
        </CardContent>
      </Card>

      <h2 className="text-lg font-semibold">Ohjaamasi harjoittelujaksot</h2>
      {internshipsLoading
        ? <p className="text-muted-foreground">Ladataan…</p>
        : error || response?.success === false
          ? <p role="alert">Harjoittelujaksoja ei voitu ladata. Yritä hetken päästä uudelleen.</p>
          : internships.length === 0
            ? <p className="text-muted-foreground">Sinulla ei ole käynnissä olevia harjoittelujaksoja.</p>
            : (
              <ul className="space-y-3">
                {internships.map(internship => (
                  <li key={internship.id}>
                    <Card>
                      <CardHeader>
                        <CardTitle>{internship.student ? `${internship.student.firstName} ${internship.student.lastName}` : 'Opiskelija'}</CardTitle>
                        <CardDescription>
                          {[internshipPeriod(internship), internship.workplace?.name, internship.qualificationUnit?.name].filter(Boolean).join(' · ')}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">
                          Työpäiviä <strong className="text-foreground">{internship.workdayCount}</strong>
                          {' · '}Yhteensä <strong className="text-foreground">{formatMinutes(internship.totalMinutes)}</strong>
                          {internship.lastEntryAt && <> · Viimeisin {shortDate(internship.lastEntryAt)}</>}
                          {internship.unreviewedCount > 0 && (
                            <> · <strong className="text-amber-800">{internship.unreviewedCount} odottaa hyväksyntää</strong></>
                          )}
                        </p>
                        <Button asChild>
                          <Link to={`${SUPERVISOR_HOME}/internships/${internship.id}`}>
                            <NotebookPen />
                            Avaa työpäiväkirja
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
    </div>
  );
}
