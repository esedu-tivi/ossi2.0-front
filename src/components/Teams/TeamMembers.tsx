// The student's team of a group work (#79): "Ryhmä: Tessi Testaaja, Hoks Testi", or waiting.
// A teacher looking at a student's board gives the student, whose team it then is.
import { useQuery } from '@apollo/client';
import { Users } from 'lucide-react';
import { GET_PROJECT_TEAMS } from '@/graphql/Teams';
import { memberName, type TeamsData } from './team-types';

export default function TeamMembers({ projectId, studentId, className }: { projectId: string | number; studentId?: string | number; className?: string }) {
  const { data } = useQuery<TeamsData>(GET_PROJECT_TEAMS, { variables: { projectId: String(projectId) }, fetchPolicy: 'cache-and-network' });
  const teams = data?.projectTeams;
  const team = teams?.teams?.find(t => studentId !== undefined
    ? t.members.some(member => String(member.studentId) === String(studentId))
    : t.id === teams.myTeamId);
  if (!team) return null;
  const waiting = team.status === 'WAITING';
  return (
    <span className={`flex items-start gap-1 text-xs text-muted-foreground ${className ?? ''}`}>
      <Users className="mt-0.5 size-3 shrink-0" />
      {waiting
        ? <span>Odottaa tiimikaveria ({team.members.length}/{teams?.groupMin ?? 2})</span>
        : <span>Ryhmä: {team.members.map(memberName).join(', ')}</span>}
    </span>
  );
}
