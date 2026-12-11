import { gql } from '@apollo/client';

const HOLIDAYS = `
  success
  status
  message
  holidays {
    id
    label
    start
    end
    updatedAt
    updatedBy {
      id
      firstName
      lastName
    }
  }
`;

/** The school's holidays, set by admins; no work is planned on them in the etenemissuunnitelmat. */
export const GET_SCHOOL_HOLIDAYS = gql`
  query SchoolHolidays {
    schoolHolidays {
      ${HOLIDAYS}
    }
  }
`;

export const ADD_SCHOOL_HOLIDAYS = gql`
  mutation AddSchoolHolidays($holidays: [SchoolHolidayInput!]!) {
    addSchoolHolidays(holidays: $holidays) {
      ${HOLIDAYS}
    }
  }
`;

export const UPDATE_SCHOOL_HOLIDAY = gql`
  mutation UpdateSchoolHoliday($id: ID!, $holiday: SchoolHolidayInput!) {
    updateSchoolHoliday(id: $id, holiday: $holiday) {
      ${HOLIDAYS}
    }
  }
`;

export const REMOVE_SCHOOL_HOLIDAY = gql`
  mutation RemoveSchoolHoliday($id: ID!) {
    removeSchoolHoliday(id: $id) {
      ${HOLIDAYS}
    }
  }
`;
