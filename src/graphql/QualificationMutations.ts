import { gql } from '@apollo/client';

// Checks ePerusteet for new and changed perusteet and imports them.
export const SYNC_QUALIFICATIONS = gql`
  mutation SyncQualifications {
    syncQualifications {
      status
      success
      message
      results {
        perusteId
        name
        status
        message
        changes {
          addedUnits
          removedUnits
          addedCompetences
          removedCompetences
          addedTitles
          removedTitles
        }
      }
    }
  }
`;

// Takes a unit out of use (hidden when choosing units) or back into use.
export const SET_QUALIFICATION_UNIT_ACTIVE = gql`
  mutation SetQualificationUnitActive($id: ID!, $isActive: Boolean!) {
    setQualificationUnitActive(id: $id, isActive: $isActive) {
      status
      success
      message
      unit {
        id
        isActive
      }
    }
  }
`;

// A local unit (paikallisesti tarjottava tutkinnon osa) for editing.
export const GET_LOCAL_QUALIFICATION_UNIT = gql`
  query GetLocalQualificationUnit($id: ID!) {
    qualificationUnit(id: $id) {
      id
      name
      scope
      isLocal
      qualificationIds
      competenceRequirementGroups {
        id
        title
        requirements {
          id
          description
        }
      }
    }
  }
`;

const LOCAL_UNIT_RESPONSE = `
  status
  success
  message
  unit {
    id
  }
`;

export const CREATE_LOCAL_QUALIFICATION_UNIT = gql`
  mutation CreateLocalQualificationUnit($unit: LocalQualificationUnitInput!) {
    createLocalQualificationUnit(unit: $unit) { ${LOCAL_UNIT_RESPONSE} }
  }
`;

export const UPDATE_LOCAL_QUALIFICATION_UNIT = gql`
  mutation UpdateLocalQualificationUnit($id: ID!, $unit: LocalQualificationUnitInput!) {
    updateLocalQualificationUnit(id: $id, unit: $unit) { ${LOCAL_UNIT_RESPONSE} }
  }
`;

export const DELETE_LOCAL_QUALIFICATION_UNIT = gql`
  mutation DeleteLocalQualificationUnit($id: ID!) {
    deleteLocalQualificationUnit(id: $id) { status success message }
  }
`;

// Units from other qualifications.
export const GET_EPERUSTEET_QUALIFICATIONS = gql`
  query GetEPerusteetQualifications {
    ePerusteetQualifications {
      id
      name
      diaarinumero
      educationCode
      validFrom
      validUntil
      transitionEndsAt
    }
  }
`;

export const GET_EPERUSTEET_UNITS = gql`
  query GetEPerusteetUnits($perusteId: ID!) {
    ePerusteetUnits(perusteId: $perusteId) {
      id
      name
      scope
      inQualificationIds
      competenceRequirementGroups {
        id
        title
        requirements {
          id
          description
        }
      }
    }
  }
`;

export const ADD_UNITS_FROM_OTHER_QUALIFICATION = gql`
  mutation AddUnitsFromOtherQualification($perusteId: ID!, $unitIds: [ID!]!, $qualificationIds: [ID!]!) {
    addUnitsFromOtherQualification(perusteId: $perusteId, unitIds: $unitIds, qualificationIds: $qualificationIds) {
      status
      success
      message
      createdUnits
      createdLinks
    }
  }
`;

export const REMOVE_UNIT_FROM_OTHER_QUALIFICATION = gql`
  mutation RemoveUnitFromOtherQualification($id: ID!) {
    removeUnitFromOtherQualification(id: $id) { status success message }
  }
`;
