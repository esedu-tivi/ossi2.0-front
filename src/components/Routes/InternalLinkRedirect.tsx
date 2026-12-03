// OSSI's own links "/themes/<id>" and "/projects/<id>" (issue #60) open the teacher's or the
// student's page of the theme or project.
import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '@/utils/auth-context';

const InternalLinkRedirect = ({ kind }: { kind: 'theme' | 'project' }) => {
  const { id } = useParams();
  const { role } = useAuth();
  if (role === 'teacher') {
    return <Navigate replace to={kind === 'theme' ? `/qualificationunitparts/${id}` : `/teacherprojects/${id}`} />;
  }
  return <Navigate replace to={kind === 'theme' ? `/studentdashboard/themes/${id}` : `/studentdashboard/projects/${id}`} />;
};

export default InternalLinkRedirect;
