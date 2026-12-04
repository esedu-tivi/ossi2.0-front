// The teacher's overview of group works (#79): the teams waiting for team mates first, with
// how long they have waited and how many members are still needed, then the teams at work.
// A project opens its page, where its teams are managed (e.g. moving a waiting student).

import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ChevronRight, Hourglass, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GET_GROUP_WORK_TEAMS } from '@/graphql/Teams';
import { memberName, type Team } from './team-types';

interface OverviewTeam extends Team {
  createdAt: string;
  startedAt: string | null;
  project: { id: string; name: string | null; groupMin: number; groupMax: number };
}

/** "odottanut alle päivän", "odottanut 3 pv" */
const waited = (since: string, now = new Date()) => {
  const days = Math.floor((now.getTime() - new Date(since).getTime()) / 86_400_000);
  return days < 1 ? 'odottanut alle päivän' : `odottanut ${days} pv`;
};

const members = (team: Team) => team.members.map(m => `${memberName(m)}${m.groupName ? ` (${m.groupName})` : ''}`).join(', ');

export default function GroupWorksOverview() {
  const { data } = useQuery<{ groupWorkTeams: { teams: OverviewTeam[] | null } | null }>(GET_GROUP_WORK_TEAMS, { fetchPolicy: 'cache-and-network' });
  const teams = data?.groupWorkTeams?.teams ?? [];
  const waiting = teams.filter(t => t.status === 'WAITING');
  const started = teams.filter(t => t.status !== 'WAITING');

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><Users className="size-5" /> Ryhmätyöt</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ei vielä ryhmätöitä. Kun opiskelija perustaa ryhmän tai liittyy sellaiseen, se näkyy tässä.</p>
        ) : waiting.length === 0 ? (
          <p className="text-sm text-muted-foreground">Kukaan ei odota tiimikaveria.</p>
        ) : (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-medium"><Hourglass className="size-4 text-amber-600" /> Odottaa tiimikaveria ({waiting.length})</p>
            <ul className="divide-y rounded-md border">
              {waiting.map(team => {
                const needed = Math.max(0, team.project.groupMin - team.members.length);
                return (
                  <li key={team.id}>
                    <Link to={`/teacherprojects/${team.project.id}`} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{team.project.name}</span>
                        <span className="block text-muted-foreground">{members(team)}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-muted-foreground">
                        tarvitaan {needed} {needed === 1 ? 'jäsen' : 'jäsentä'}
                        <span className="block">{waited(team.createdAt)}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {started.length > 0 && (
          <details className="group">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <ChevronRight className="size-4 transition-transform group-open:rotate-90" /> Työn alla ({started.length})
            </summary>
            <ul className="mt-2 divide-y rounded-md border">
              {started.map(team => (
                <li key={team.id}>
                  <Link to={`/teacherprojects/${team.project.id}`} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{team.project.name}</span>
                      <span className="block text-muted-foreground">{members(team)}</span>
                    </span>
                    {team.startedAt && <span className="shrink-0 text-xs text-muted-foreground">aloitettu {new Date(team.startedAt).toLocaleDateString('fi-FI')}</span>}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
