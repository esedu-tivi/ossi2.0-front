import { useQuery } from '@apollo/client';
import { GET_STAFF } from '@/graphql/Staff';
import { useTeacherRole } from './useTeacherRole';

/** For an admin: the number of new staff waiting for approval; 0 for others. */
export function usePendingStaffCount() {
  const { isAdmin } = useTeacherRole();
  const { data } = useQuery<{ staff: { staff: unknown[] | null } | null }>(GET_STAFF, {
    variables: { role: 'PENDING' },
    skip: !isAdmin,
    fetchPolicy: 'cache-and-network',
  });
  return isAdmin ? data?.staff?.staff?.length ?? 0 : 0;
}
