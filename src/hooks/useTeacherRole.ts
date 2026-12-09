// The logged-in teacher's role (issue #75): ADMIN may also change the curriculum and give
// roles, TEACHER reviews projects, COUNSELOR (opo) follows students and edits HOKS, PENDING
// waits for an admin's approval. The services check the role too; the user interface only
// hides what the role does not allow.
import { useQuery } from '@apollo/client';
import { useAuth } from '@/utils/auth-context';
import { GET_MY_ROLE } from '@/graphql/Staff';

export type TeacherRole = 'ADMIN' | 'TEACHER' | 'COUNSELOR' | 'PENDING';

export const ROLE_LABEL: Record<TeacherRole, string> = {
  ADMIN: 'Pääkäyttäjä',
  TEACHER: 'Opettaja',
  COUNSELOR: 'Opo',
  PENDING: 'Odottaa hyväksyntää',
};

export function useTeacherRole() {
  const { role: userType } = useAuth();
  const isTeacher = userType === 'teacher';
  const { data, loading } = useQuery<{ me: { user: { id: string; role?: TeacherRole | null } | null } | null }>(GET_MY_ROLE, {
    skip: !isTeacher,
  });
  const role = isTeacher ? data?.me?.user?.role ?? null : null;
  return {
    role,
    /** The logged-in teacher's user id, e.g. for their own comments. */
    userId: isTeacher ? data?.me?.user?.id ?? null : null,
    loading: isTeacher && loading,
    /** Projects, themes, qualifications and roles. */
    isAdmin: role === 'ADMIN',
    /** Reviewing projects; workplaces and internships. */
    canReview: role === 'ADMIN' || role === 'TEACHER',
    isPending: role === 'PENDING',
  };
}
