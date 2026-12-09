// The osaamiset of an internship's qualification unit for the job supervisor and the
// teacher: which the student has gained, and the supervisor's observations (shown at work,
// comment). An observation is not an acknowledgement; a teacher acknowledges the osaaminen.
import { gql } from '@apollo/client';

const OBSERVATION_FIELDS = `
  competenceRequirementId
  internshipId
  demonstrated
  comment
  author { id firstName lastName }
  createdAt
  updatedAt
`;

const COMPETENCES_FIELDS = `
  status
  success
  message
  competences {
    unit {
      id
      name
      peruste { id name }
    }
    unitCompletion { method acknowledgedAt }
    groups {
      id
      title
      requirements {
        id
        description
        acknowledgement { method acknowledgedAt thisInternship }
        observation {
          ${OBSERVATION_FIELDS}
        }
      }
    }
  }
`;

export const SUPERVISOR_INTERNSHIP_COMPETENCES = gql`
  query SupervisorInternshipCompetences($id: ID!) {
    supervisorInternshipCompetences(id: $id) {
      ${COMPETENCES_FIELDS}
    }
  }
`;

/** The same for a teacher (or the student): with the job supervisor's observations. */
export const INTERNSHIP_COMPETENCES = gql`
  query InternshipCompetences($id: ID!) {
    internshipCompetences(id: $id) {
      ${COMPETENCES_FIELDS}
    }
  }
`;

/** Marks an osaaminen shown at work and/or comments on it; with neither the observation is removed. */
export const SET_COMPETENCE_OBSERVATION = gql`
  mutation SetCompetenceObservation($internshipId: ID!, $competenceId: ID!, $demonstrated: Boolean!, $comment: String) {
    setCompetenceObservation(internshipId: $internshipId, competenceId: $competenceId, demonstrated: $demonstrated, comment: $comment) {
      status
      success
      message
      observation {
        ${OBSERVATION_FIELDS}
      }
    }
  }
`;
