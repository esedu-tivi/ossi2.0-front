// A project for the student (issue #60): its description and materials, its themes, and the
// student's status. OSSI links to a project ("/projects/<id>") open this page for a student.
import { useQuery } from '@apollo/client';
import { useParams } from 'react-router-dom';
import BackButton from '@/components/common/back-button';
import { StudentProject } from '@/types';
import { GET_PROJECT_BY_ID } from '@/graphql/GetProjectById';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import ProjectView from './ProjectView';
import { useLogView } from '@/hooks/useLogView';

interface Project {
  id: string;
  name: string;
  description: string | null;
  materials: string | null;
  duration: number | null;
  includedInQualificationUnitParts: { id: string; name: string }[];
}

const StudentProjectPage = () => {
  const { id } = useParams();
  const { data, loading, error } = useQuery<{ project: { project: Project | null } | null }>(GET_PROJECT_BY_ID, { variables: { id } });
  const { data: own } = useQuery(GET_STUDENT_PROJECTS);
  useLogView(id ? { action: 'PROJECT_VIEW', projectId: id } : null);

  if (error) return <p className="p-4 text-destructive">Haku epäonnistui: {error.message}</p>;
  if (loading) return <p className="p-4 text-muted-foreground">Haetaan projektia...</p>;
  const project = data?.project?.project;
  if (!project) return <p className="p-4 text-muted-foreground">Projektia ei löytynyt.</p>;

  const status = (own?.me?.user?.assignedProjects ?? [])
    .find((p: StudentProject) => String(p.parentProject.id) === String(project.id))?.projectStatus;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <BackButton />
      <ProjectView project={{ ...project, themes: project.includedInQualificationUnitParts }} status={status} />
    </div>
  );
};

export default StudentProjectPage;
