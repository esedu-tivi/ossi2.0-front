// A project for the student (issue #60): its description and materials, its themes, and the
// student's status. OSSI links to a project ("/projects/<id>") open this page for a student.
import { useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import BackButton from '@/components/common/back-button';
import RichText from '@/components/common/RichText';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { storedTextToHtml } from '@/lib/rich-text';
import { StudentProject } from '@/types';
import { GET_PROJECT_BY_ID } from '@/graphql/GetProjectById';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import StudentProjectStatus from './StudentProjectStatus';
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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          <p className="text-sm text-muted-foreground">
            {project.includedInQualificationUnitParts.map((theme, index) => (
              <span key={theme.id}>
                {index > 0 && ', '}
                <Link to={`/studentdashboard/themes/${theme.id}`} className="underline-offset-4 hover:underline">{theme.name}</Link>
              </span>
            ))}
            {Number(project.duration) > 0 && ` · arvioitu kesto ${project.duration} päivää`}
          </p>
        </div>
        <StudentProjectStatus projectId={project.id} status={status} />
      </div>
      <Card>
        <CardHeader className="py-3"><CardTitle>Kuvaus</CardTitle></CardHeader>
        <CardContent><RichText text={storedTextToHtml(project.description)} empty="Ei kuvausta." /></CardContent>
      </Card>
      {project.materials && (
        <Card>
          <CardHeader className="py-3"><CardTitle>Materiaalit</CardTitle></CardHeader>
          <CardContent><RichText text={storedTextToHtml(project.materials)} /></CardContent>
        </Card>
      )}
    </div>
  );
};

export default StudentProjectPage;
