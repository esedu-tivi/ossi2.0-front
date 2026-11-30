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
