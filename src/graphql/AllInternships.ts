import { gql } from '@apollo/client';

/** All internships for teachers: who is where, supervised by whom, and how the diary goes. */
export const ALL_INTERNSHIPS = gql`
  query AllInternships {
    allInternships {
      status
      success
      message
      internships {
        id
        startDate
        endDate
        status
        student { id firstName lastName groupName }
        workplace { id name }
        jobSupervisor { id firstName lastName email phoneNumber }
        teacher { id firstName lastName }
        qualificationUnit { id name }
        workdayCount
        unreviewedCount
        lastEntryAt
      }
    }
  }
`;
