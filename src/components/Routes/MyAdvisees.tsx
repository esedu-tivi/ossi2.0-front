// "Omat ohjattavat" (/teacherdashboard/advisees): the students whose vastuuohjaaja the teacher
// is, with their latest login and HOKS discussion; those away too long or whose discussion is
// due first when chosen. Below, the vastuuohjaaja of a whole group is set at once.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Combobox, { type Option } from '@/components/common/combobox';
import { useAlerts } from '@/context/use-alerts';
import { GET_MY_ID } from '@/graphql/TeacherSettings';
import { GET_ADVISOR_OPTIONS, GET_MY_ADVISEES, SET_GROUP_ADVISOR } from '@/graphql/Advising';
import { daysSince, fiDate, type Advisee } from '@/components/Advising/advising-types';
import { cn } from '@/lib/utils';

interface Options {
  teacherProfiles: { profiles: { userId: string; firstName: string; lastName: string }[] | null } | null;
  studentGroups: { studentGroups: { id: string; groupId: string; studentCount: number | null }[] | null } | null;
}

const needsAttention = (a: Advisee) => a.inactive || a.hoksOverdue;

function GroupAdvisor() {
  const { addAlert } = useAlerts();
  const { data: options } = useQuery<Options>(GET_ADVISOR_OPTIONS);
  const { data: me } = useQuery<{ me: { user: { id: string } | null } | null }>(GET_MY_ID);
  const [group, setGroup] = useState<Option | null>(null);
  const [advisor, setAdvisor] = useState<Option | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setGroupAdvisor, { loading }] = useMutation<{ setGroupAdvisor: { success: boolean; message: string | null; changed: number | null; students: number | null } }>(
    SET_GROUP_ADVISOR, { refetchQueries: ['MyAdvisees', 'StudentAdvising'] });

  const teachers: Option[] = (options?.teacherProfiles?.profiles ?? []).map(p => ({ id: p.userId, name: `${p.firstName} ${p.lastName}` }));
  const groups: Option[] = (options?.studentGroups?.studentGroups ?? []).map(g => ({ id: g.id, name: `${g.groupId}${g.studentCount != null ? ` (${g.studentCount})` : ''}` }));
  const chosenAdvisor = advisor ?? teachers.find(t => String(t.id) === me?.me?.user?.id) ?? null;

  const save = async () => {
    if (!group || !chosenAdvisor) return;
    setError(null);
    try {
      const result = (await setGroupAdvisor({ variables: { groupId: String(group.id), advisorId: String(chosenAdvisor.id) } })).data?.setGroupAdvisor;
      if (!result?.success) return setError(result?.message ?? 'Tallennus epäonnistui.');
      addAlert(`${chosenAdvisor.name} on nyt ryhmän ${group.name.replace(/ \(\d+\)$/, '')} vastuuohjaaja (${result.changed ?? 0} uutta opiskelijaa).`, 'success');
      setGroup(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4"><CardTitle className="text-base">Ryhmän vastuuohjaaja</CardTitle></CardHeader>
      <CardContent className="space-y-3 px-4">
        <p className="text-sm text-muted-foreground">Asettaa saman vastuuohjaajan ryhmän kaikille opiskelijoille. Yksittäisen opiskelijan vastuuohjaajan voi vaihtaa opiskelijan sivulta.</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Combobox id="advisor-group" label="Ryhmä" value={group} options={groups} onChange={(_, option) => setGroup(option)} placeholder="Valitse ryhmä..." />
          <Combobox id="group-advisor" label="Vastuuohjaaja" value={chosenAdvisor} options={teachers} onChange={(_, option) => setAdvisor(option)} placeholder="Valitse vastuuohjaaja..." />
          <Button onClick={save} disabled={!group || !chosenAdvisor || loading}>{loading ? 'Asetetaan...' : 'Aseta'}</Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}

export default function MyAdvisees() {
  const { data, loading, error } = useQuery<{ myAdvisees: { success: boolean; message: string | null; advisees: Advisee[] | null } }>(GET_MY_ADVISEES, { fetchPolicy: 'cache-and-network' });
  const [onlyAttention, setOnlyAttention] = useState(false);
  const advisees = data?.myAdvisees?.advisees ?? [];
  const attention = advisees.filter(needsAttention);
  const shown = onlyAttention ? attention : advisees;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Omat ohjattavat</h1>
        <p className="text-sm text-muted-foreground">
          Opiskelijat, joiden vastuuohjaaja olet. Saat ilmoituksen, jos opiskelija ei kirjaudu OSSIin, ja muistutuksen, kun HOKS-keskustelusta on 180 päivää.
        </p>
      </div>

      <Card className="gap-3 py-4">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-4">
          <CardTitle className="text-base">
            {advisees.length} {advisees.length === 1 ? 'ohjattava' : 'ohjattavaa'}
            {attention.length > 0 && <span className="ml-2 font-normal text-muted-foreground">· {attention.length} vaatii huomiota</span>}
          </CardTitle>
          <div className="flex gap-1" role="group" aria-label="Näytä">
            <Button size="sm" variant={onlyAttention ? 'ghost' : 'secondary'} onClick={() => setOnlyAttention(false)} aria-pressed={!onlyAttention}>Kaikki</Button>
            <Button size="sm" variant={onlyAttention ? 'secondary' : 'ghost'} onClick={() => setOnlyAttention(true)} aria-pressed={onlyAttention}>Vaatii huomiota</Button>
          </div>
        </CardHeader>
        <CardContent className="px-4">
          {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
          {loading && !data && <p className="text-sm text-muted-foreground">Haetaan ohjattavia...</p>}
          {data && advisees.length === 0 && <p className="text-sm text-muted-foreground">Sinulla ei ole vielä ohjattavia. Aseta itsesi vastuuohjaajaksi opiskelijan sivulla tai koko ryhmälle alla.</p>}
          {data && advisees.length > 0 && shown.length === 0 && <p className="text-sm text-muted-foreground">Kaikki ohjattavat ovat kirjautuneet ja HOKS-keskustelut ajan tasalla.</p>}
          {shown.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Opiskelija</th>
                    <th className="py-2 pr-3 font-medium">Ryhmä</th>
                    <th className="py-2 pr-3 font-medium">Viimeksi kirjautunut</th>
                    <th className="py-2 font-medium">HOKS-keskustelu</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(a => (
                    <tr key={a.studentId} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        <Link to={`/teacherdashboard/students/${a.studentId}`} className="font-medium text-primary underline-offset-4 hover:underline">
                          {a.firstName} {a.lastName}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">{a.groupName ?? '–'}</td>
                      <td className="py-2 pr-3">
                        {a.lastLoginAt ? <>{fiDate(a.lastLoginAt)} <span className="text-muted-foreground">({daysSince(a.lastLoginAt)} pv)</span></> : <span className="text-muted-foreground">Ei tiedossa</span>}
                        {a.inactive && <Badge variant="destructive" className="ml-2">Poissa</Badge>}
                      </td>
                      <td className="py-2">
                        <span>{a.lastHoksDiscussion ? fiDate(a.lastHoksDiscussion) : <span className="text-muted-foreground">Ei kirjattu</span>}</span>
                        {a.hoksDueAt && (
                          <span className={cn('ml-2 text-xs', a.hoksOverdue ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                            {a.hoksOverdue ? 'myöhässä' : 'seuraava viim.'} {fiDate(a.hoksDueAt)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <GroupAdvisor />
    </div>
  );
}
