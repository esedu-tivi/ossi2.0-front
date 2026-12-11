import { gql } from '@apollo/client';

const DEMO_FIELDS = gql`
  fragment DemoFields on Demo {
    studentId
    firstName
    lastName
    groupName
    advisor {
      id
      firstName
      lastName
    }
    projectId
    projectName
    duration
    units {
      id
      name
    }
    status
    startDate
    deadline
    returnedAt
    reviewedAt
  }
`;

/** The näytöt the students are doing; with done also those accepted in the last 90 days. */
export const GET_DEMOS = gql`
  ${DEMO_FIELDS}
  query Demos($done: Boolean) {
    demos(done: $done) {
      success
      status
      message
      demos {
        ...DemoFields
      }
    }
  }
`;

export const SET_DEMO_DEADLINE = gql`
  ${DEMO_FIELDS}
  mutation SetDemoDeadline($studentId: ID!, $projectId: ID!, $deadline: String) {
    setDemoDeadline(studentId: $studentId, projectId: $projectId, deadline: $deadline) {
      success
      status
      message
      demo {
        ...DemoFields
      }
    }
  }
`;
