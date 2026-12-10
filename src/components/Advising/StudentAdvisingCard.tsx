// On a student's page for staff (HOKS tab): the student's vastuuohjaaja, when they last logged
// in and after how many days without a login the advisor is told, and the HOKS discussions:
// the latest, when the next is due (180 days), recording one and the earlier ones.
import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { AlertTriangle, CalendarCheck, LogIn, UserCheck, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Combobox, { type Option } from '@/components/common/combobox';
import { useAlerts } from '@/context/use-alerts';
import { GET_MY_ID } from '@/graphql/TeacherSettings';
import {
  ADD_HOKS_DISCUSSION, GET_ADVISOR_OPTIONS, GET_STUDENT_ADVISING, REMOVE_HOKS_DISCUSSION, SET_INACTIVITY_ALERT_DAYS, SET_STUDENT_ADVISOR,
} from '@/graphql/Advising';
import { daysSince, fiDate, personName, today, type AdvisingResponse, type StudentAdvising } from './advising-types';

interface Options {
  teacherProfiles: { profiles: { userId: string; firstName: string; lastName: string }[] | null } | null;
}

const Section = ({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground [&_svg]:size-4">{icon}{title}</h3>
    {children}
  </section>
);

function AdvisingForm({ advising }: { advising: StudentAdvising }) {
  const { addAlert } = useAlerts();
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(String(advising.inactivityAlertDays));
  const [date, setDate] = useState(today());
  const { data: me } = useQuery<{ me: { user: { id: string } | null } | null }>(GET_MY_ID);
  const { data: options } = useQuery<Options>(GET_ADVISOR_OPTIONS);
  const myId = me?.me?.user?.id;

  const refetch = { refetchQueries: ['MyAdvisees'] };
  const [setAdvisor, { loading: settingAdvisor }] = useMutation<{ setStudentAdvisor: AdvisingResponse }>(SET_STUDENT_ADVISOR, refetch);
  const [setInactivityDays, { loading: settingDays }] = useMutation<{ setInactivityAlertDays: AdvisingResponse }>(SET_INACTIVITY_ALERT_DAYS);
  const [addDiscussion, { loading: adding }] = useMutation<{ addHoksDiscussion: AdvisingResponse }>(ADD_HOKS_DISCUSSION, refetch);
  const [removeDiscussion] = useMutation<{ removeHoksDiscussion: AdvisingResponse }>(REMOVE_HOKS_DISCUSSION, refetch);

  /** Runs a change; the answer updates the cache (same studentId). */
  const run = async (action: () => Promise<{ data?: Record<string, AdvisingResponse> | null }>, done?: string) => {
    setError(null);
    try {
      const result = Object.values((await action()).data ?? {})[0];
      if (!result?.success) setError(result?.message ?? 'Tallennus epäonnistui.');
      else if (done) addAlert(done, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const studentId = advising.studentId;
  const teachers: Option[] = (options?.teacherProfiles?.profiles ?? []).map(p => ({ id: p.userId, name: `${p.firstName} ${p.lastName}` }));
  const advisorOption = advising.advisor ? { id: advising.advisor.id, name: personName(advising.advisor) } : null;
  const absent = advising.lastLoginAt ? daysSince(advising.lastLoginAt) : null;
  const inactive = advising.inactivityAlertDays > 0 && absent !== null && absent >= advising.inactivityAlertDays;
  const latest = advising.hoksDiscussions[0] ?? null;
  const overdue = advising.hoksDueAt ? new Date(advising.hoksDueAt) <= new Date() : false;
  const daysChanged = days !== String(advising.inactivityAlertDays);

  return (
    <div className="space-y-4">
      <div className="grid gap-6 md:grid-cols-3">
        <Section icon={<UserCheck />} title="Vastuuohjaaja">
          <Combobox
            id="advisor"
            label="Vastuuohjaaja"
            value={advisorOption}
            options={teachers}
            placeholder="Valitse vastuuohjaaja..."
            onChange={(_, option) => {
              if (option && String(option.id) !== advising.advisor?.id) {
                void run(() => setAdvisor({ variables: { studentId, advisorId: String(option.id) } }), `Vastuuohjaajaksi asetettiin ${option.name}.`);
              }
            }}
          />
          <div className="flex flex-wrap gap-2">
            {myId && advising.advisor?.id !== myId && (
              <Button size="sm" variant="outline" disabled={settingAdvisor} onClick={() => run(() => setAdvisor({ variables: { studentId, advisorId: myId } }), 'Olet nyt opiskelijan vastuuohjaaja.')}>
                Aseta minut
              </Button>
            )}
            {advising.advisor && (
              <Button size="sm" variant="ghost" disabled={settingAdvisor} onClick={() => run(() => setAdvisor({ variables: { studentId, advisorId: null } }), 'Vastuuohjaaja poistettiin.')}>
                Poista vastuuohjaaja
              </Button>
            )}
          </div>
          {!advising.advisor && (
            <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>Opiskelijalla ei ole vastuuohjaajaa. Vastuuohjaaja saa ilmoituksen poissaolosta ja muistutuksen HOKS-keskustelusta.</span>
            </p>
          )}
        </Section>

        <Section icon={<LogIn />} title="Kirjautuminen">
          <p className="text-sm">
            {advising.lastLoginAt
              ? <>Viimeksi {fiDate(advising.lastLoginAt)} <span className="text-muted-foreground">({absent === 0 ? 'tänään' : `${absent} pv sitten`})</span></>
              : <span className="text-muted-foreground">Ei tiedossa</span>}
            {inactive && <Badge variant="destructive" className="ml-2">Poissa</Badge>}
          </p>
          <div className="space-y-1">
            <Label htmlFor="inactivity-days" className="text-xs font-normal text-muted-foreground">Ilmoitus vastuuohjaajalle, jos ei kirjaudu (päivää, 0 = ei ilmoitusta)</Label>
            <div className="flex gap-2">
              <Input id="inactivity-days" type="number" min={0} max={365} value={days} onChange={e => setDays(e.target.value)} className="h-8 w-24" />
              {daysChanged && (
                <Button size="sm" disabled={settingDays} onClick={() => run(() => setInactivityDays({ variables: { studentId, days: Number(days) } }), 'Poissaolon raja tallennettu.')}>
                  Tallenna
                </Button>
              )}
            </div>
          </div>
        </Section>

        <Section icon={<CalendarCheck />} title="HOKS-keskustelu">
          <p className="text-sm">
            {latest ? <>Viimeksi {fiDate(latest.date)}</> : <span className="text-muted-foreground">Ei kirjattu</span>}
          </p>
          {advising.hoksDueAt && (
            <p className={overdue ? 'text-sm font-medium text-destructive' : 'text-sm text-muted-foreground'}>
              {overdue ? 'Myöhässä: ' : 'Seuraava viimeistään '}{fiDate(advising.hoksDueAt)}
            </p>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="hoks-date" className="text-xs font-normal text-muted-foreground">Keskustelun päivä</Label>
              <Input id="hoks-date" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} className="h-8 w-40" />
            </div>
            <Button size="sm" disabled={adding || !date} onClick={() => run(() => addDiscussion({ variables: { studentId, date } }), `HOKS-keskustelu ${fiDate(date)} kirjattu.`)}>
              Kirjaa keskustelu
            </Button>
          </div>
          {advising.hoksDiscussions.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">Kirjatut keskustelut ({advising.hoksDiscussions.length})</summary>
              <ul className="mt-1 space-y-1">
                {advising.hoksDiscussions.map(d => (
                  <li key={d.id} className="flex items-center gap-2">
                    <span className="flex-1">
                      {fiDate(d.date)}
                      {d.recordedBy && <span className="text-muted-foreground"> · kirjasi {personName(d.recordedBy)}</span>}
                    </span>
                    <Button
                      size="icon" variant="ghost" className="size-7"
                      aria-label={`Poista keskustelu ${fiDate(d.date)}`}
                      onClick={() => run(() => removeDiscussion({ variables: { studentId, discussionId: d.id } }), 'Keskustelu poistettiin.')}
                    >
                      <X className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Section>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export default function StudentAdvisingCard({ studentId }: { studentId: string }) {
  const { data, error } = useQuery<{ studentAdvising: AdvisingResponse }>(GET_STUDENT_ADVISING, { variables: { studentId }, fetchPolicy: 'cache-and-network' });
  const advising = data?.studentAdvising?.advising;

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4"><CardTitle className="text-base">Ohjaus</CardTitle></CardHeader>
      <CardContent className="px-4">
        {error && <p className="text-sm text-destructive">Ohjauksen tietojen haku epäonnistui: {error.message}</p>}
        {!error && !advising && <p className="text-sm text-muted-foreground">{data?.studentAdvising?.message ?? 'Haetaan...'}</p>}
        {/* A new form when the limit changes elsewhere, so that the field shows it. */}
        {advising && <AdvisingForm key={`${advising.studentId}-${advising.inactivityAlertDays}`} advising={advising} />}
      </CardContent>
    </Card>
  );
}
