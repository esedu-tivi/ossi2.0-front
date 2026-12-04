// A teacher's view of a group work's teams (#79): the teams and their status, forming a team
// (it starts at once), moving a student to a team and removing a member.

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Plus, Users, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { FORM_PROJECT_TEAM, GET_PROJECT_TEAMS, MOVE_TEAM_MEMBER, REMOVE_TEAM_MEMBER } from '@/graphql/Teams';
import { GET_STUDENTS } from '@/graphql/GetStudents';
import { memberName, type TeamResponse, type TeamsData } from './team-types';

interface Student { id: string; firstName: string; lastName: string; groupId: string | null }

export default function TeamsManager({ projectId }: { projectId: string }) {
  const variables = { projectId };
  const { addAlert } = useAlerts();
  const { data } = useQuery<TeamsData>(GET_PROJECT_TEAMS, { variables, fetchPolicy: 'cache-and-network' });
  const { data: studentData } = useQuery<{ students: { students: Student[] | null } | null }>(GET_STUDENTS);
  const refetchQueries = [GET_PROJECT_TEAMS];
  const [form] = useMutation<{ formProjectTeam: TeamResponse }>(FORM_PROJECT_TEAM, { refetchQueries });
  const [move] = useMutation<{ moveTeamMember: TeamResponse }>(MOVE_TEAM_MEMBER, { refetchQueries });
  const [remove] = useMutation<{ removeTeamMember: TeamResponse }>(REMOVE_TEAM_MEMBER, { refetchQueries });
  const [newTeam, setNewTeam] = useState<string[]>([]);
  const [toAdd, setToAdd] = useState('');
  const [moving, setMoving] = useState<Record<string, string>>({});

  const info = data?.projectTeams;
  const teams = info?.teams ?? [];
  const max = info?.groupMax ?? 4;
  const students = [...(studentData?.students?.students ?? [])].sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fi'));
  const name = (id: string) => { const s = students.find(st => String(st.id) === String(id)); return s ? `${s.firstName} ${s.lastName}` : id; };
  const option = (s: Student) => `${s.lastName} ${s.firstName}${s.groupId ? ` (${s.groupId})` : ''}`;

  const run = async (action: () => Promise<TeamResponse>, done: string) => {
    try {
      const response = await action();
      if (!response?.success) return addAlert(response?.message ?? 'Toiminto epäonnistui.', 'error');
      addAlert(done, 'success');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-4">
        <CardTitle className="flex items-center gap-2 text-base"><Users className="size-5" /> Ryhmät</CardTitle>
        <p className="text-sm text-muted-foreground">
          Opiskelijat muodostavat ryhmät itse ({info?.groupMin ?? 2}–{max} henkeä). Voit muodostaa ryhmän, joka alkaa heti, ja siirtää opiskelijan ryhmästä toiseen.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {teams.length === 0 ? <p className="text-sm text-muted-foreground">Ei vielä ryhmiä.</p> : (
          <ul className="space-y-2">
            {teams.map((team, i) => (
              <li key={team.id} className="space-y-2 rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Ryhmä {i + 1}</span>
                  <Badge variant={team.status === 'STARTED' ? 'default' : 'outline'}>
                    {team.status === 'STARTED' ? 'Työn alla' : `Odottaa (${team.members.length}/${info?.groupMin ?? 2})`}
                  </Badge>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {team.members.map(m => (
                    <li key={m.studentId} className="flex items-center gap-1 rounded-full border bg-card py-0.5 pl-3 pr-1 text-sm">
                      {memberName(m)}{m.groupName ? <span className="text-muted-foreground"> · {m.groupName}</span> : null}
                      <Button variant="ghost" size="icon-sm" aria-label={`Poista ryhmästä: ${memberName(m)}`} title="Poista ryhmästä"
                        onClick={() => run(async () => (await remove({ variables: { projectId, teamId: team.id, studentId: m.studentId } })).data?.removeTeamMember, `${memberName(m)} poistettu ryhmästä.`)}>
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
                {team.members.length < max && (
                  <div className="flex gap-2">
                    <Select value={moving[team.id] ?? ''} onValueChange={value => setMoving(prev => ({ ...prev, [team.id]: value }))}>
                      <SelectTrigger className="w-full max-w-xs" aria-label={`Siirrä opiskelija ryhmään ${i + 1}`}><SelectValue placeholder="Siirrä opiskelija ryhmään" /></SelectTrigger>
                      <SelectContent>
                        {students.filter(s => !team.members.some(m => String(m.studentId) === String(s.id))).map(s => <SelectItem key={s.id} value={String(s.id)}>{option(s)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button variant="outline" disabled={!moving[team.id]} onClick={async () => {
                      const studentId = moving[team.id];
                      await run(async () => (await move({ variables: { projectId, teamId: team.id, studentId } })).data?.moveTeamMember, `${name(studentId)} siirretty ryhmään ${i + 1}.`);
                      setMoving(prev => ({ ...prev, [team.id]: '' }));
                    }}>Siirrä</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2 rounded-md border border-dashed p-3">
          <Label>Muodosta uusi ryhmä</Label>
          {newTeam.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {newTeam.map(id => (
                <li key={id} className="flex items-center gap-1 rounded-full border bg-card py-0.5 pl-3 pr-1 text-sm">
                  {name(id)}
                  <Button variant="ghost" size="icon-sm" aria-label={`Poista: ${name(id)}`} onClick={() => setNewTeam(prev => prev.filter(x => x !== id))}><X className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Select value={toAdd} onValueChange={setToAdd}>
              <SelectTrigger className="w-full max-w-xs" aria-label="Lisää opiskelija uuteen ryhmään"><SelectValue placeholder="Valitse opiskelija" /></SelectTrigger>
              <SelectContent>
                {students.filter(s => !newTeam.includes(String(s.id))).map(s => <SelectItem key={s.id} value={String(s.id)}>{option(s)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" disabled={!toAdd || newTeam.length >= max} onClick={() => { setNewTeam(prev => [...prev, toAdd]); setToAdd(''); }}>
              <Plus className="size-4" /> Lisää
            </Button>
            <Button disabled={newTeam.length === 0} onClick={async () => {
              await run(async () => (await form({ variables: { projectId, studentIds: newTeam } })).data?.formProjectTeam, 'Ryhmä muodostettu ja ryhmätyö aloitettu.');
              setNewTeam([]);
            }}>Muodosta ryhmä</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
