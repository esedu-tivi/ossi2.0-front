import { gql } from '@apollo/client';

// Perusteet imported from ePerusteet, for browsing under "Tutkinnot".
export const GET_QUALIFICATIONS = gql`
  query GetQualifications {
    qualifications {
      id
      name
      diaarinumero
      educationCode
      validFrom
      validUntil
      transitionEndsAt
      syncedAt
      unitCount
      titleCount
    }
  }
`;

export const GET_QUALIFICATION = gql`
  query GetQualification($id: ID!) {
    qualification(id: $id) {
      id
      name
      diaarinumero
      educationCode
      validFrom
      validUntil
      transitionEndsAt
      syncedAt
      titles {
        id
        name
        mandatoryUnits {
          id
        }
      }
      units {
        id
        name
        scope
        isMandatory
        isActive
        isLocal
        isAdded
        borrowedFromName
        competenceRequirementGroups {
          id
          title
          requirements {
            id
            description
          }
        }
        parts {
          id
          name
        }
      }
    }
  }
`;
