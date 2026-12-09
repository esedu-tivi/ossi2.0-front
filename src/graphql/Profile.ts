import { gql } from '@apollo/client';

const PROFILE_FIELDS = `
  userId
  firstName
  lastName
  email
  scope
  teacherRole
  groupName
  about
  contactInfo
  phone
  bookingUrl
  githubUrl
  websiteUrl
  updatedAt
`;

export const GET_PROFILE = gql`
  query Profile($userId: ID!) {
    profile(userId: $userId) {
      success
      status
      message
      profile {
        ${PROFILE_FIELDS}
      }
    }
  }
`;

export const GET_TEACHER_PROFILES = gql`
  query TeacherProfiles {
    teacherProfiles {
      success
      message
      profiles {
        ${PROFILE_FIELDS}
        ownGroup
      }
    }
  }
`;

export const UPDATE_PROFILE = gql`
  mutation UpdateProfile($profile: UserProfileInput!) {
    updateProfile(profile: $profile) {
      success
      status
      message
      profile {
        ${PROFILE_FIELDS}
      }
    }
  }
`;
