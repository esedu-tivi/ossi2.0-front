// The cache keeps a student's advising by the student, so a change's answer shows at once.
import { describe, expect, it } from 'vitest';
import { client } from '../apolloClient';
import { GET_STUDENT_ADVISING, SET_STUDENT_ADVISOR } from '../Advising';

const advising = (advisor: { id: string; firstName: string; lastName: string } | null) => ({
  __typename: 'StudentAdvising', studentId: '10',
  advisor: advisor && { __typename: 'PersonName', ...advisor },
  advisorAssignedAt: advisor ? '2026-12-18T10:00:00Z' : null, inactivityAlertDays: 14, lastLoginAt: null, hoksDiscussions: [], hoksDueAt: null,
});
const response = (advisor: Parameters<typeof advising>[0]) => ({ __typename: 'StudentAdvisingResponse', success: true, status: 200, message: null, advising: advising(advisor) });

describe('apollo cache', () => {
  it('shows the vastuuohjaaja set by a mutation on the student\'s card', () => {
    const cache = client.cache;
    cache.writeQuery({ query: GET_STUDENT_ADVISING, variables: { studentId: '10' }, data: { studentAdvising: response(null) } });
    // As Apollo writes a mutation's answer.
    cache.write({ dataId: 'ROOT_MUTATION', query: SET_STUDENT_ADVISOR, variables: { studentId: '10', advisorId: '21' }, result: { setStudentAdvisor: response({ id: '21', firstName: 'Olli', lastName: 'Opettaja' }) } });

    const shown = cache.readQuery<{ studentAdvising: ReturnType<typeof response> }>({ query: GET_STUDENT_ADVISING, variables: { studentId: '10' } });
    expect(shown?.studentAdvising.advising.advisor).toMatchObject({ firstName: 'Olli', lastName: 'Opettaja' });
  });
});
