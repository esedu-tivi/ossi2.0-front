// Starting a group work (#79): the student sees the teams waiting for team mates (and the
// started ones with room), joins one, or forms a team and waits. A waiting team can be left.
// The team starts when it has its minimum members; then the project is at work for everyone.

import { useApolloClient, useMutation, useQuery } from '@apollo/client';
import { UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAlerts } from '@/context/use-alerts';
import { FORM_PROJECT_TEAM, GET_PROJECT_TEAMS, JOIN_PROJECT_TEAM, LEAVE_PROJECT_TEAM } from '@/graphql/Teams';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import { memberName, type TeamResponse, type TeamsData } from './team-types';

export default function TeamPicker({ projectId, onStarted }: { projectId: string | number; onStarted?: () => void }) {
  const variables = { projectId: String(projectId) };
  const client = useApolloClient();
  const { addAlert } = useAlerts();
  const { data, loading } = useQuery<TeamsData>(GET_PROJECT_TEAMS, { variables, fetchPolicy: 'network-only' });
  const refetchQueries = [GET_PROJECT_TEAMS];
  const [form, { loading: forming }] = useMutation<{ formProjectTeam: TeamResponse }>(FORM_PROJECT_TEAM, { refetchQueries });
  const [join, { loading: joining }] = useMutation<{ joinProjectTeam: TeamResponse }>(JOIN_PROJECT_TEAM, { refetchQueries });
  const [leave, { loading: leaving }] = useMutation<{ leaveProjectTeam: TeamResponse }>(LEAVE_PROJECT_TEAM, { refetchQueries });
  const busy = forming || joining || leaving;

  const info = data?.projectTeams;
  const min = info?.groupMin ?? 2;
  const max = info?.groupMax ?? 4;
  const teams = info?.teams ?? [];
  const mine = teams.find(t => t.id === info?.myTeamId);

  const run = async (action: () => Promise<TeamResponse>, done: (r: NonNullable<TeamResponse>) => string) => {
    try {
      const response = await action();
      if (!response?.success) return addAlert(response?.message ?? 'Toiminto epäonnistui.', 'error');
      addAlert(done(response), 'success');
      if (response.team?.status === 'STARTED') {
        await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
        onStarted?.();
      }
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  if (loading && !info) return <p className="text-sm text-muted-foreground">Haetaan ryhmiä...</p>;

  if (mine) {
    return (
      <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
        <p className="flex items-center gap-2 font-medium"><Users className="size-4" /> Ryhmäsi odottaa tiimikaveria ({mine.members.length}/{min})</p>
        <p className="text-muted-foreground">Ryhmässä: {mine.members.map(memberName).join(', ')}. Ryhmätyö alkaa, kun ryhmässä on {min} jäsentä.</p>
        <Button variant="outline" size="sm" disabled={busy}
          onClick={() => run(async () => (await leave({ variables: { ...variables, teamId: mine.id } })).data?.leaveProjectTeam, () => 'Poistuit ryhmästä.')}>
          Poistu ryhmästä
        </Button>
      </div>
    );
  }

  const others = teams.filter(t => t.members.length < max);
  return (
    <div className="space-y-3 text-sm">
      <p>Ryhmätyö tehdään {min === max ? `${min}` : `${min}–${max}`} hengen ryhmässä. Liity ryhmään, joka odottaa tiimikaveria, tai perusta oma ryhmä ja jää odottamaan.</p>
      {others.length === 0 ? (
        <p className="text-muted-foreground">Kukaan ei odota vielä tiimikaveria.</p>
      ) : (
        <ul className="space-y-2">
          {others.map(team => (
            <li key={team.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
              <span>
                <span className="font-medium">{team.members.map(memberName).join(', ')}</span>
                <span className="block text-xs text-muted-foreground">
                  {team.status === 'WAITING' ? `Odottaa tiimikaveria (${team.members.length}/${min})` : `Työn alla, tilaa ${max - team.members.length}`}
                  {team.members[0]?.groupName ? ` · ${team.members[0].groupName}` : ''}
                </span>
              </span>
              <Button size="sm" disabled={busy}
                onClick={() => run(async () => (await join({ variables: { ...variables, teamId: team.id } })).data?.joinProjectTeam,
                  r => (r.team?.status === 'STARTED' ? 'Liityit ryhmään. Ryhmätyö on työn alla.' : 'Liityit ryhmään. Odotetaan vielä tiimikaveria.'))}>
                Liity
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" disabled={busy}
        onClick={() => run(async () => (await form({ variables })).data?.formProjectTeam,
          r => (r.team?.status === 'STARTED' ? 'Ryhmätyö aloitettu.' : 'Ryhmä perustettu. Odotetaan tiimikaveria.'))}>
        <UserPlus className="size-4" /> Perusta ryhmä ja odota tiimikaveria
      </Button>
    </div>
  );
}
