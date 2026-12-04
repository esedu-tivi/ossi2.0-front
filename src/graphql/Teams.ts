import { gql } from '@apollo/client';

// Group work teams (issue #79).

const TEAM_FIELDS = `
  id
  status
  members {
    studentId
    firstName
    lastName
    groupName
  }
`;

export const GET_PROJECT_TEAMS = gql`
  query ProjectTeams($projectId: ID!) {
    projectTeams(projectId: $projectId) {
      success
      message
      groupMin
      groupMax
      myTeamId
      teams { ${TEAM_FIELDS} }
    }
  }
`;

const TEAM_RESPONSE = `success status message started team { ${TEAM_FIELDS} }`;

export const FORM_PROJECT_TEAM = gql`
  mutation FormProjectTeam($projectId: ID!, $studentIds: [ID!]) {
    formProjectTeam(projectId: $projectId, studentIds: $studentIds) { ${TEAM_RESPONSE} }
  }
`;

export const JOIN_PROJECT_TEAM = gql`
  mutation JoinProjectTeam($projectId: ID!, $teamId: ID!) {
    joinProjectTeam(projectId: $projectId, teamId: $teamId) { ${TEAM_RESPONSE} }
  }
`;

export const LEAVE_PROJECT_TEAM = gql`
  mutation LeaveProjectTeam($projectId: ID!, $teamId: ID!) {
    leaveProjectTeam(projectId: $projectId, teamId: $teamId) { ${TEAM_RESPONSE} }
  }
`;

export const MOVE_TEAM_MEMBER = gql`
  mutation MoveTeamMember($projectId: ID!, $teamId: ID!, $studentId: ID!) {
    moveTeamMember(projectId: $projectId, teamId: $teamId, studentId: $studentId) { ${TEAM_RESPONSE} }
  }
`;

export const REMOVE_TEAM_MEMBER = gql`
  mutation RemoveTeamMember($projectId: ID!, $teamId: ID!, $studentId: ID!) {
    removeTeamMember(projectId: $projectId, teamId: $teamId, studentId: $studentId) { ${TEAM_RESPONSE} }
  }
`;

export const GET_GROUP_WORK_TEAMS = gql`
  query GroupWorkTeams {
    groupWorkTeams {
      success
      message
      teams {
        ${TEAM_FIELDS}
        createdAt
        startedAt
        project {
          id
          name
          groupMin
          groupMax
        }
      }
    }
  }
`;
