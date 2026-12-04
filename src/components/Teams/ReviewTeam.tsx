// On a group work's review page (#79): the student's team, whom the review concerns too.
import { useQuery } from '@apollo/client';
import { Users } from 'lucide-react';
import { GET_PROJECT_TEAMS } from '@/graphql/Teams';
import { memberName, type TeamsData } from './team-types';

export default function ReviewTeam({ projectId, studentId }: { projectId: string; studentId: string }) {
  const { data } = useQuery<TeamsData>(GET_PROJECT_TEAMS, { variables: { projectId: String(projectId) } });
  const team = data?.projectTeams?.teams?.find(t => t.members.some(m => String(m.studentId) === String(studentId)));
  if (!team) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm">
      <Users className="size-4 shrink-0 text-muted-foreground" />
      Ryhmätyö: {team.members.map(memberName).join(', ')}. Arvio koskee koko ryhmää.
    </p>
  );
}
