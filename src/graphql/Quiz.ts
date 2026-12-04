import { gql } from '@apollo/client';

// Quick tests (issue #77) and tests (#78): the questions, answering them, the attempts, and
// a teacher opening a test to a student or a group.

export const GET_QUIZ = gql`
  query Quiz($projectId: ID!) {
    quiz(projectId: $projectId) {
      success
      status
      message
      passPercent
      questions {
        id
        type
        text
        multiple
        options {
          id
          text
          isCorrect
        }
      }
    }
  }
`;

export const SAVE_QUIZ = gql`
  mutation SaveQuiz($projectId: ID!, $passPercent: Int, $questions: [QuizQuestionInput!]!) {
    saveQuiz(projectId: $projectId, passPercent: $passPercent, questions: $questions) {
      success
      status
      message
      questionCount
      passPercent
    }
  }
`;

const ATTEMPT_FIELDS = `
  id
  score
  correctCount
  questionCount
  passed
  createdAt
  answers {
    questionId
    question
    chosen
    correct
    open
    text
  }
`;

export const SUBMIT_QUIZ_ATTEMPT = gql`
  mutation SubmitQuizAttempt($projectId: ID!, $answers: [QuizAnswerInput!]!) {
    submitQuizAttempt(projectId: $projectId, answers: $answers) {
      success
      status
      message
      passPercent
      awaitingReview
      attempt { ${ATTEMPT_FIELDS} }
    }
  }
`;

export const GET_QUIZ_ATTEMPTS = gql`
  query QuizAttempts($projectId: ID!, $studentId: ID) {
    quizAttempts(projectId: $projectId, studentId: $studentId) {
      success
      status
      message
      attempts { ${ATTEMPT_FIELDS} }
    }
  }
`;

export const GET_TEST_UNLOCKS = gql`
  query TestUnlocks($projectId: ID!) {
    testUnlocks(projectId: $projectId) {
      success
      message
      unlocks {
        id
        studentId
        studentName
        groupId
        groupName
        createdAt
      }
    }
  }
`;

export const UNLOCK_TEST = gql`
  mutation UnlockTest($projectId: ID!, $studentId: ID, $groupId: ID) {
    unlockTest(projectId: $projectId, studentId: $studentId, groupId: $groupId) {
      success
      status
      message
      id
    }
  }
`;

export const REMOVE_TEST_UNLOCK = gql`
  mutation RemoveTestUnlock($projectId: ID!, $unlockId: ID!) {
    removeTestUnlock(projectId: $projectId, unlockId: $unlockId) {
      success
      status
      message
    }
  }
`;
