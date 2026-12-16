import { gql } from '@apollo/client';

// Viesti Testi: direct conversations between two OSSI users.
const CONVERSATION_FIELDS = gql`
  fragment ConversationFields on Conversation {
    id
    createdAt
    participants {
      email
    }
  }
`;

const MESSAGE_FIELDS = gql`
  fragment MessageFields on Message {
    id
    content
    createdAt
    sender {
      email
    }
  }
`;

export const GET_CONVERSATIONS = gql`
  query Conversations {
    conversations {
      ...ConversationFields
    }
  }
  ${CONVERSATION_FIELDS}
`;

export const GET_MESSAGES = gql`
  query Messages($conversationId: ID!) {
    messages(conversationId: $conversationId) {
      ...MessageFields
    }
  }
  ${MESSAGE_FIELDS}
`;

export const CREATE_CONVERSATION = gql`
  mutation CreateConversation($email: ID!) {
    createConversation(participantIds: [$email]) {
      ...ConversationFields
    }
  }
  ${CONVERSATION_FIELDS}
`;

export const SEND_MESSAGE = gql`
  mutation SendMessage($conversationId: ID!, $content: String!) {
    sendMessage(conversationId: $conversationId, content: $content) {
      ...MessageFields
    }
  }
  ${MESSAGE_FIELDS}
`;

export const DELETE_CONVERSATION = gql`
  mutation DeleteConversation($conversationId: ID!) {
    deleteConversation(conversationId: $conversationId)
  }
`;

export const MESSAGE_RECEIVED = gql`
  subscription MessageReceived($conversationId: ID!) {
    messageReceived(conversationId: $conversationId) {
      ...MessageFields
    }
  }
  ${MESSAGE_FIELDS}
`;

export const CONVERSATION_DELETED = gql`
  subscription ConversationDeleted($conversationId: ID!) {
    conversationDeleted(conversationId: $conversationId)
  }
`;
