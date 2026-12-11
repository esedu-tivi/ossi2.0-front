import { gql } from '@apollo/client';

// The content editor: a qualification's units, their osaamiset and themes, and the themes'
// projects in order with the osaamiset they give, for seeing what is missing.
export const GET_CURRICULUM_TREE = gql`
  query CurriculumTree($id: ID!) {
    qualification(id: $id) {
      id
      name
      units {
        id
        name
        scope
        isMandatory
        isActive
        isLocal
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
          projects {
            id
            name
            isActive
            type
            competenceRequirements {
              id
            }
          }
        }
      }
    }
  }
`;

/** A theme's projects in a new order, without saving the theme. */
export const UPDATE_PART_PROJECT_ORDER = gql`
  mutation UpdatePartProjectOrder($partId: ID!, $projectOrder: [ID!]!) {
    updatePartProjectOrder(partId: $partId, projectOrder: $projectOrder) {
      success
      status
      message
    }
  }
`;
