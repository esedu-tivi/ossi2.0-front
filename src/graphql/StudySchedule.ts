import { gql } from '@apollo/client';

const RESPONSE = `
  success
  status
  message
`;

export const STUDY_SCHEDULE_FIELDS = gql`
  fragment StudyScheduleFields on StudySchedule {
    studentId
    title
    startDate
    studiesStartDate
    rows {
      key
      kind
      projectId
      unitId
      theme
      label
      days
      note
    }
    breaks {
      key
      label
      start
      end
    }
    notes
    updatedAt
    updatedBy {
      id
      firstName
      lastName
    }
  }
`;

/**
 * A student's etenemissuunnitelma for a teacher, and what a new one is computed from: the units
 * with their teemat and projects (with durations), the student's projects, acknowledged osaamiset
 * and units, and internships.
 */
export const GET_STUDY_SCHEDULE_DATA = gql`
  ${STUDY_SCHEDULE_FIELDS}
  query StudyScheduleData($studentId: ID!) {
    studySchedule(studentId: $studentId) {
      ${RESPONSE}
      schedule {
        ...StudyScheduleFields
      }
    }
    student(id: $studentId) {
      student {
        id
        firstName
        lastName
        groupId
        studyingQualification {
          id
          name
        }
        studyingQualificationTitle {
          id
          name
        }
        assignedQualificationUnits {
          id
          name
          scope
          parts {
            id
            name
            projects {
              id
              name
              duration
              type
              competenceRequirements {
                id
              }
            }
          }
        }
        assignedProjects {
          projectId
          projectStatus
          startDate
        }
      }
    }
    studentCompetences(studentId: $studentId) {
      success
      competences {
        competenceRequirementId
      }
      unitCompletions {
        qualificationUnitId
        acknowledgedAt
      }
    }
    internships(studentId: $studentId) {
      success
      internships {
        id
        startDate
        endDate
        workplace {
          id
          name
        }
      }
    }
  }
`;

/** The logged-in student's own etenemissuunnitelma. */
export const GET_MY_STUDY_SCHEDULE = gql`
  ${STUDY_SCHEDULE_FIELDS}
  query MyStudySchedule($studentId: ID!) {
    studySchedule(studentId: $studentId) {
      ${RESPONSE}
      schedule {
        ...StudyScheduleFields
      }
    }
  }
`;

export const SAVE_STUDY_SCHEDULE = gql`
  ${STUDY_SCHEDULE_FIELDS}
  mutation SaveStudySchedule($studentId: ID!, $schedule: StudyScheduleInput!) {
    saveStudySchedule(studentId: $studentId, schedule: $schedule) {
      ${RESPONSE}
      schedule {
        ...StudyScheduleFields
      }
    }
  }
`;

export const REMOVE_STUDY_SCHEDULE = gql`
  mutation RemoveStudySchedule($studentId: ID!) {
    removeStudySchedule(studentId: $studentId) {
      ${RESPONSE}
    }
  }
`;

export const LOG_STUDY_CERTIFICATE = gql`
  mutation LogStudyCertificate($studentId: ID!) {
    logStudyCertificate(studentId: $studentId) {
      ${RESPONSE}
    }
  }
`;

/** Who signs the opiskelutodistus: the logged-in teacher's name and phone. */
export const GET_SIGNER = gql`
  query StudyCertificateSigner($userId: ID!) {
    profile(userId: $userId) {
      success
      profile {
        userId
        firstName
        lastName
        phone
      }
    }
  }
`;
