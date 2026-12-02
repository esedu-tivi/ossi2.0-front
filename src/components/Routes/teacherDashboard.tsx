import NotificationsBox from '../NotificationsBox';
import StudentList from '../StudentList';
import ProjectsToReview from '../Review/ProjectsToReview';

const TeacherDashboard = () => (
  <div className="space-y-6">
    <ProjectsToReview />
    <NotificationsBox />
    <StudentList />
  </div>
);

export default TeacherDashboard;
