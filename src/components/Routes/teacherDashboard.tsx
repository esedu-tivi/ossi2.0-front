import NotificationsBox from '../NotificationsBox';
import StudentList from '../StudentList';
import ProjectsToReview from '../Review/ProjectsToReview';
import { useTeacherRole } from '@/hooks/useTeacherRole';

const TeacherDashboard = () => {
  // A counselor (opo) does not review projects.
  const { canReview } = useTeacherRole();
  return (
  <div className="space-y-6">
    {canReview && <ProjectsToReview />}
    <NotificationsBox />
    <StudentList />
  </div>
  );
};

export default TeacherDashboard;
