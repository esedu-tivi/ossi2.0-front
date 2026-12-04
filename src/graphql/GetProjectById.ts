import { gql } from '@apollo/client';

export const GET_PROJECT_BY_ID = gql`
    query GetProjectById($id: ID!) {
        project(id: $id) {
            message
            status
            success
            project {
                id
                name
                type
                groupMin
                groupMax
                description
                duration
                materials
                isActive
                includedInQualificationUnitParts {
                    id
                    name
                }
                tags {
                    id
                    name
                }
                competenceRequirements {
                    description
                    id
                }
            }
        }
    }
`;
