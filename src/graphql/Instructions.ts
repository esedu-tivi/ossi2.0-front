import { gql } from '@apollo/client';

// Ohjeet: general instructions, e.g. how to connect to the VPN. Staff write them; students
// see those for all.
const INSTRUCTION_FIELDS = gql`
  fragment InstructionFields on Instruction {
    id
    title
    category
    content
    audience
    updatedAt
    updatedBy {
      id
      firstName
      lastName
    }
  }
`;

export const GET_INSTRUCTIONS = gql`
  query Instructions {
    instructions {
      success
      message
      instructions {
        ...InstructionFields
      }
    }
  }
  ${INSTRUCTION_FIELDS}
`;

export const GET_INSTRUCTION = gql`
  query Instruction($id: ID!) {
    instruction(id: $id) {
      success
      status
      message
      instruction {
        ...InstructionFields
      }
    }
  }
  ${INSTRUCTION_FIELDS}
`;

export const CREATE_INSTRUCTION = gql`
  mutation CreateInstruction($instruction: InstructionInput!) {
    createInstruction(instruction: $instruction) {
      success
      message
      instruction {
        ...InstructionFields
      }
    }
  }
  ${INSTRUCTION_FIELDS}
`;

export const UPDATE_INSTRUCTION = gql`
  mutation UpdateInstruction($id: ID!, $instruction: InstructionInput!) {
    updateInstruction(id: $id, instruction: $instruction) {
      success
      message
      instruction {
        ...InstructionFields
      }
    }
  }
  ${INSTRUCTION_FIELDS}
`;

export const DELETE_INSTRUCTION = gql`
  mutation DeleteInstruction($id: ID!) {
    deleteInstruction(id: $id) {
      success
      message
    }
  }
`;
