// Teachers' import from the old OSSI (transition period).
import { gql } from '@apollo/client';

export const GET_LEGACY_OSSI_ENABLED = gql`
  query GetLegacyOssiEnabled {
    legacyOssiEnabled
  }
`;

export const GET_LEGACY_THEME_DAYS = gql`
  query GetLegacyThemeDays($unitId: ID!, $fresh: Boolean) {
    legacyThemeDays(unitId: $unitId, fresh: $fresh) {
      status
      success
      message
      themeDays {
        id
        name
        suggested
        legacyUnitName
        legacyCurriculumName
        excerpt
        hasMaterials
        attachments
        existingPartId
      }
    }
  }
`;

export const GET_LEGACY_PROJECTS = gql`
  query GetLegacyProjects($partId: ID!, $fresh: Boolean) {
    legacyProjects(partId: $partId, fresh: $fresh) {
      status
      success
      message
      projects {
        id
        name
        active
        maxDays
        excerpt
        hasMaterials
        attachments
        skills
        legacyUnitNames
        suggested
        existingProjectId
        alreadyLinked
      }
    }
  }
`;

export const IMPORT_LEGACY_THEME_DAYS = gql`
  mutation ImportLegacyThemeDays($unitId: ID!, $themeDayIds: [ID!]!) {
    importLegacyThemeDays(unitId: $unitId, themeDayIds: $themeDayIds) {
      status
      success
      message
      createdThemes
      skippedThemes
    }
  }
`;

export const IMPORT_LEGACY_PROJECTS = gql`
  mutation ImportLegacyProjects($partId: ID!, $projectIds: [ID!]!) {
    importLegacyProjects(partId: $partId, projectIds: $projectIds) {
      status
      success
      message
      createdProjects
      linkedProjects
      competenceLinks
    }
  }
`;
