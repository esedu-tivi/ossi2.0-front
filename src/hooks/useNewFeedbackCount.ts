import { useQuery } from '@apollo/client';
import { GET_FEEDBACK } from '@/graphql/Feedback';
import { useTeacherRole } from './useTeacherRole';

/** For an admin: the number of new feedback (Ylläpito > Palautteet); 0 for others. */
export function useNewFeedbackCount() {
  const { isAdmin } = useTeacherRole();
  const { data } = useQuery<{ feedback: { feedback: { status: string }[] | null } | null }>(GET_FEEDBACK, {
    skip: !isAdmin,
    fetchPolicy: 'cache-and-network',
  });
  return isAdmin ? data?.feedback?.feedback?.filter(f => f.status === 'NEW').length ?? 0 : 0;
}
