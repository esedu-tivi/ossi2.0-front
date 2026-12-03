import { gql } from '@apollo/client';

export const GET_QUALIFICATION_UNIT_PARTS = gql`
  query GetQualificationUnitParts {
    parts {
      message
      status
      success
      parts {
        id
        name
        materials
        description
        parentQualificationUnit {
          id
          name
        }
        projects {
          id
          name
        }
      }
    }
  }
`
/** Themes and projects to link to in the editor's link dialog. */
export const GET_LINK_TARGETS = gql`
  query LinkTargets {
    parts {
      parts {
        id
        name
        parentQualificationUnit {
          id
          name
        }
      }
    }
    projects {
      projects {
        id
        name
        isActive
      }
    }
  }
`;
