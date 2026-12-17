import { gql } from '@apollo/client';

export const GET_NOTIFICATIONS = gql`
  query Notifications {
    notifications {
      message
      status
      success
      notifications {
        ... on ProjectReturnNotification {
          id
          hasBeenRead
          time
          project {
            id
            name
          }
          student {
            id
            firstName
            lastName
            groupName
          }
        }
        ... on ProjectUpdateNotification {
          id
          hasBeenRead
          updateMessage
          time
          project {
            id
            name
          }
        }
        ... on ProjectStatusChangeNotification {
          id
          hasBeenRead
          message
          status
          time
          project {
            id
            name
          }
          teacherComment
        }
        ... on DiaryCommentNotification {
          id
          hasBeenRead
          time
          internshipId
          entryId
          entryDate
          supervisorName
          workplaceName
          message
        }
        ... on CurriculumUpdateNotification {
          id
          hasBeenRead
          time
          partId
          unitId
          projectId
          message
        }
        ... on AdvisorAlertNotification {
          id
          hasBeenRead
          time
          studentId
          studentName
          groupName
          alertKind
          days
          message
          projectId
        }
        ... on FeedbackNotification {
          id
          hasBeenRead
          time
          event
          feedbackId
          feedbackKind
          message
          issueUrl
        }
        ... on NewUserNotification {
          id
          hasBeenRead
          time
          userId
          scope
          name
          email
          groupName
          message
        }
      }
    }
  }
`;
