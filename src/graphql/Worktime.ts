import { gql } from '@apollo/client';

/** A student's worktime entries, general study time included (newest first). */
export const GET_WORKTIME_ENTRIES = gql`
  query WorktimeEntries($studentId: ID!, $from: DateTime, $to: DateTime, $projectId: ID, $general: Boolean, $internshipId: ID) {
    worktimeEntries(studentId: $studentId, from: $from, to: $to, projectId: $projectId, general: $general, internshipId: $internshipId) {
      success
      message
      totalMinutes
      entries {
        id
        startDate
        endDate
        description
        durationMinutes
        project {
          id
          name
        }
        internship {
          id
          workplaceName
        }
        reviewStatus
        reviewedAt
        reviewedBy {
          id
          firstName
          lastName
        }
        comments {
          id
          content
          createdAt
          updatedAt
          author {
            id
            firstName
            lastName
            role
          }
        }
      }
    }
  }
`;

/** The student's open projects without worktime for the student's number of weekdays. */
export const GET_WORKTIME_REMINDERS = gql`
  query WorktimeReminders($studentId: ID!) {
    worktimeReminders(studentId: $studentId) {
      success
      reminderDays
      projects {
        projectId
        name
        lastEntryAt
        weekdaysWithoutWorktime
      }
      internships {
        internshipId
        workplaceName
        lastEntryAt
        weekdaysWithoutWorktime
      }
    }
  }
`;

/** Teacher: after how many weekdays without worktime the student is reminded; 0 or null = no reminder. */
export const SET_WORKTIME_REMINDER_DAYS = gql`
  mutation SetWorktimeReminderDays($studentId: ID!, $days: Int) {
    setWorktimeReminderDays(studentId: $studentId, days: $days) {
      success
      message
      reminderDays
    }
  }
`;
