// A teacher opens a test (#78) to a student or a group before its theme is done, and closes it
// again. The test also opens by itself when the theme's other projects are accepted or their
// osaamiset acknowledged. A näyttö (DEMO) likewise, when the unit's other projects are done.

import { useState } from 'react';
import { gql, useMutation, useQuery } from '@apollo/client';
import { LockOpen, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { GET_TEST_UNLOCKS, REMOVE_TEST_UNLOCK, UNLOCK_TEST } from '@/graphql/Quiz';
import { GET_STUDENTS } from '@/graphql/GetStudents';

const GET_GROUPS = gql`
  query TestUnlockGroups {
    studentGroups {
      studentGroups {
        id
        groupId
      }
    }
  }
`;

interface Unlock { id: string; studentId: string | null; studentName: string | null; groupId: string | null; groupName: string | null; createdAt: string }
type Response = { success: boolean; message?: string | null } | null | undefined;

export default function TestUnlocks({ projectId, demo = false }: { projectId: string; demo?: boolean }) {
  const noun = demo ? 'Näyttö' : 'Testi';
  const { addAlert } = useAlerts();
  const { data } = useQuery<{ testUnlocks: { unlocks: Unlock[] | null } | null }>(GET_TEST_UNLOCKS, { variables: { projectId }, fetchPolicy: 'cache-and-network' });
  const { data: groupData } = useQuery<{ studentGroups: { studentGroups: { id: string; groupId: string }[] | null } | null }>(GET_GROUPS);
  const { data: studentData } = useQuery<{ students: { students: { id: string; firstName: string; lastName: string; groupId: string | null }[] | null } | null }>(GET_STUDENTS);
  const refetchQueries = [GET_TEST_UNLOCKS];
  const [unlock, { loading }] = useMutation<{ unlockTest: Response }>(UNLOCK_TEST, { refetchQueries });
  const [remove] = useMutation<{ removeTestUnlock: Response }>(REMOVE_TEST_UNLOCK, { refetchQueries });
  const [groupId, setGroupId] = useState('');
  const [studentId, setStudentId] = useState('');

  const unlocks = data?.testUnlocks?.unlocks ?? [];
  const groups = [...(groupData?.studentGroups?.studentGroups ?? [])].sort((a, b) => a.groupId.localeCompare(b.groupId, 'fi'));
  const students = [...(studentData?.students?.students ?? [])].sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fi'));

  const run = async (action: () => Promise<Response>, done: string) => {
    try {
      const response = await action();
      if (!response?.success) return addAlert(response?.message ?? 'Tallennus epäonnistui.', 'error');
      addAlert(done, 'success');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const open = async (target: { groupId?: string; studentId?: string }, name: string) => {
    await run(async () => (await unlock({ variables: { projectId, ...target } })).data?.unlockTest, `${noun} avattu: ${name}.`);
    setGroupId('');
    setStudentId('');
  };

  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-4">
        <CardTitle className="flex items-center gap-2 text-base"><LockOpen className="size-5" /> {demo ? 'Näytön' : 'Testin'} avaaminen</CardTitle>
        <p className="text-sm text-muted-foreground">
          {noun} avautuu opiskelijalle itsestään, kun {demo ? 'tutkinnon osan' : 'teeman'} muut projektit on hyväksytty tai niiden osaamiset kuitattu.
          Voit avata sen aiemmin opiskelijalle tai koko ryhmälle.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {unlocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{demo ? 'Näyttöä' : 'Testiä'} ei ole avattu kenellekään erikseen.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {unlocks.map(u => (
              <li key={u.id} className="flex items-center gap-1 rounded-full border bg-card py-0.5 pl-3 pr-1 text-sm">
                {u.groupName ? `Ryhmä ${u.groupName}` : u.studentName}
                <Button variant="ghost" size="icon-sm" aria-label={`Sulje ${noun.toLowerCase()}: ${u.groupName ?? u.studentName}`} title="Sulje"
                  onClick={() => run(async () => (await remove({ variables: { projectId, unlockId: u.id } })).data?.removeTestUnlock, `${noun} suljettu.`)}>
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="unlock-group">Avaa ryhmälle</Label>
            <div className="flex gap-2">
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger id="unlock-group" className="w-full"><SelectValue placeholder="Valitse ryhmä" /></SelectTrigger>
                <SelectContent>{groups.map(g => <SelectItem key={g.id} value={String(g.id)}>{g.groupId}</SelectItem>)}</SelectContent>
              </Select>
              <Button disabled={!groupId || loading} onClick={() => open({ groupId }, `ryhmä ${groups.find(g => String(g.id) === groupId)?.groupId ?? ''}`)}>Avaa</Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="unlock-student">Avaa opiskelijalle</Label>
            <div className="flex gap-2">
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger id="unlock-student" className="w-full"><SelectValue placeholder="Valitse opiskelija" /></SelectTrigger>
                <SelectContent>
                  {students.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.lastName} {s.firstName}{s.groupId ? ` (${s.groupId})` : ''}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button disabled={!studentId || loading} onClick={() => {
                const s = students.find(st => String(st.id) === studentId);
                void open({ studentId }, s ? `${s.firstName} ${s.lastName}` : '');
              }}>Avaa</Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
