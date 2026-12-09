import { gql } from '@apollo/client';

/** A student's acknowledged osaamiset and whole units (issue #61), and the job supervisors' observations. */
export const GET_STUDENT_COMPETENCES = gql`
  query StudentCompetences($studentId: ID!) {
    studentCompetences(studentId: $studentId) {
      success
      message
      competences {
        competenceRequirementId
        method
        description
        project {
          id
          name
        }
        internship {
          id
          workplaceName
        }
        unitCompletionId
        acknowledgedBy {
          firstName
          lastName
        }
        acknowledgedAt
      }
      unitCompletions {
        id
        qualificationUnitId
        method
        description
        acknowledgedBy {
          firstName
          lastName
        }
        acknowledgedAt
      }
      observations {
        competenceRequirementId
        internshipId
        demonstrated
        comment
        author {
          id
          firstName
          lastName
        }
        workplaceName
        updatedAt
      }
    }
  }
`;

export const ACKNOWLEDGE_COMPETENCES = gql`
  mutation AcknowledgeCompetences($studentId: ID!, $competenceIds: [ID!]!, $method: CompetenceMethod!, $description: String, $internshipId: ID) {
    acknowledgeCompetences(studentId: $studentId, competenceIds: $competenceIds, method: $method, description: $description, internshipId: $internshipId) {
      success
      message
      acknowledged
    }
  }
`;

export const REMOVE_COMPETENCE_ACKNOWLEDGEMENT = gql`
  mutation RemoveCompetenceAcknowledgement($studentId: ID!, $competenceId: ID!) {
    removeCompetenceAcknowledgement(studentId: $studentId, competenceId: $competenceId) {
      success
      message
    }
  }
`;

export const ACKNOWLEDGE_QUALIFICATION_UNIT = gql`
  mutation AcknowledgeQualificationUnit($studentId: ID!, $qualificationUnitId: ID!, $method: CompetenceMethod!, $description: String, $internshipId: ID) {
    acknowledgeQualificationUnit(studentId: $studentId, qualificationUnitId: $qualificationUnitId, method: $method, description: $description, internshipId: $internshipId) {
      success
      message
      acknowledged
      alreadyAcknowledged
    }
  }
`;

export const REMOVE_QUALIFICATION_UNIT_ACKNOWLEDGEMENT = gql`
  mutation RemoveQualificationUnitAcknowledgement($studentId: ID!, $qualificationUnitId: ID!) {
    removeQualificationUnitAcknowledgement(studentId: $studentId, qualificationUnitId: $qualificationUnitId) {
      success
      message
    }
  }
`;
