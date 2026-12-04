// A group work's team (issue #79) as the API gives it.

export interface TeamMember { studentId: string; firstName: string | null; lastName: string | null; groupName: string | null }
export interface Team { id: string; status: 'WAITING' | 'STARTED' | string; members: TeamMember[] }
export interface TeamsData {
  projectTeams: { success: boolean; message: string | null; groupMin: number | null; groupMax: number | null; myTeamId: string | null; teams: Team[] | null } | null;
}
export type TeamResponse = { success: boolean; message?: string | null; started?: boolean | null; team?: Team | null } | null | undefined;

export const memberName = (m: TeamMember) => `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim();
