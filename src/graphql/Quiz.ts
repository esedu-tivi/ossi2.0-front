import { gql } from '@apollo/client';

// Quick tests (issue #77): the questions, answering them and the attempts.

export const GET_QUIZ = gql`
  query Quiz($projectId: ID!) {
    quiz(projectId: $projectId) {
      success
      status
      message
      passPercent
      questions {
        id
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
  }
`;

export const SUBMIT_QUIZ_ATTEMPT = gql`
  mutation SubmitQuizAttempt($projectId: ID!, $answers: [QuizAnswerInput!]!) {
    submitQuizAttempt(projectId: $projectId, answers: $answers) {
      success
      status
      message
      passPercent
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
