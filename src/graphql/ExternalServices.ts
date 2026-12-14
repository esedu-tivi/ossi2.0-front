import { gql } from '@apollo/client';

const SERVICE = `
  id
  slug
  name
  description
  launchUrl
  forStudents
  forStaff
  icon
  enabled
  updatedAt
  updatedBy {
    id
    firstName
    lastName
  }
`;

/** The user's menu: the enabled external services for their role. */
export const GET_MENU_SERVICES = gql`
  query ExternalServicesMenu {
    externalServices {
      success
      services {
        id
        slug
        name
        description
        icon
      }
    }
  }
`;

/** Admins: every external service, and what a service needs for checking the launch tokens. */
export const GET_ALL_SERVICES = gql`
  query AllExternalServices {
    allExternalServices {
      success
      message
      services {
        ${SERVICE}
      }
    }
    externalServiceSetup {
      success
      setup {
        issuer
        algorithm
        jwksUrl
        ossiUrl
        publicKeyPem
        publicJwk
      }
    }
  }
`;

export const ADD_SERVICE = gql`
  mutation AddExternalService($service: ExternalServiceInput!) {
    addExternalService(service: $service) {
      success
      message
      service {
        ${SERVICE}
      }
    }
  }
`;

export const UPDATE_SERVICE = gql`
  mutation UpdateExternalService($id: ID!, $service: ExternalServiceInput!) {
    updateExternalService(id: $id, service: $service) {
      success
      message
      service {
        ${SERVICE}
      }
    }
  }
`;

export const REMOVE_SERVICE = gql`
  mutation RemoveExternalService($id: ID!) {
    removeExternalService(id: $id) {
      success
      message
    }
  }
`;

/** The service's address with a one-minute, single-use launch token. */
export const LAUNCH_SERVICE = gql`
  mutation LaunchExternalService($slug: String!) {
    launchExternalService(slug: $slug) {
      success
      message
      url
    }
  }
`;
