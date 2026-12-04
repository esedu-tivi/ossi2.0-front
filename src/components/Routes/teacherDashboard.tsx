import NotificationsBox from '../NotificationsBox';
import StudentList from '../StudentList';
import ProjectsToReview from '../Review/ProjectsToReview';
import GroupWorksOverview from '../Teams/GroupWorksOverview';
import { useTeacherRole } from '@/hooks/useTeacherRole';

const TeacherDashboard = () => {
  // A counselor (opo) does not review projects.
  const { canReview } = useTeacherRole();
  return (
  <div className="space-y-6">
    {canReview && <ProjectsToReview />}
    {/* Group works and the teams waiting for team mates (#79). */}
    <GroupWorksOverview />
    <NotificationsBox />
    <StudentList />
  </div>
  );
};

export default TeacherDashboard;
