// A theme for the student (issue #60): its description, materials and projects with the
// student's status. OSSI links to a theme ("/themes/<id>") open this page for a student.
import { useQuery } from '@apollo/client';
import { useParams } from 'react-router-dom';
import BackButton from '@/components/common/back-button';
import RichText from '@/components/common/RichText';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { storedTextToHtml } from '@/lib/rich-text';
import { ProjectStatus, StudentProject } from '@/types';
import { GET_QUALIFICATION_UNIT_PART_BY_ID } from '@/graphql/GetQualificationUnitPartById';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import StudentProjectStatus from './StudentProjectStatus';
import { useLogView } from '@/hooks/useLogView';

interface Theme {
  id: string;
  name: string;
  description: string | null;
  materials: string | null;
  parentQualificationUnit: { id: string; name: string } | null;
  projects: { id: string; name: string }[] | null;
}

const StudentThemePage = () => {
  const { id } = useParams();
  const { data, loading, error } = useQuery<{ part: { part: Theme | null } | null }>(GET_QUALIFICATION_UNIT_PART_BY_ID, { variables: { partId: id } });
  const { data: own } = useQuery(GET_STUDENT_PROJECTS);
  useLogView(id ? { action: 'THEME_VIEW', partId: id } : null);

  if (error) return <p className="p-4 text-destructive">Haku epäonnistui: {error.message}</p>;
  if (loading) return <p className="p-4 text-muted-foreground">Haetaan teemaa...</p>;
  const theme = data?.part?.part;
  if (!theme) return <p className="p-4 text-muted-foreground">Teemaa ei löytynyt.</p>;

  const statusOf = new Map<string, ProjectStatus>((own?.me?.user?.assignedProjects ?? [])
    .map((p: StudentProject) => [String(p.parentProject.id), p.projectStatus]));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <BackButton />
      <div>
        <h1 className="text-2xl font-bold">{theme.name}</h1>
        {theme.parentQualificationUnit && <p className="text-muted-foreground">{theme.parentQualificationUnit.name}</p>}
      </div>
      <Card>
        <CardHeader className="py-3"><CardTitle>Kuvaus</CardTitle></CardHeader>
        <CardContent><RichText text={storedTextToHtml(theme.description)} empty="Ei kuvausta." /></CardContent>
      </Card>
      {theme.materials && (
        <Card>
          <CardHeader className="py-3"><CardTitle>Materiaalit</CardTitle></CardHeader>
          <CardContent><RichText text={storedTextToHtml(theme.materials)} /></CardContent>
        </Card>
      )}
      <Card>
        <CardHeader className="py-3"><CardTitle>Projektit</CardTitle></CardHeader>
        <CardContent>
          {(theme.projects ?? []).length === 0
            ? <p className="text-sm text-muted-foreground">Teemassa ei ole projekteja.</p>
            : (
              <ul className="divide-y rounded-md border">
                {(theme.projects ?? []).map(project => (
                  <li key={project.id} className="flex flex-wrap items-center gap-2 p-3">
                    <span className="min-w-0 flex-1 font-medium">{project.name}</span>
                    <StudentProjectStatus projectId={project.id} status={statusOf.get(String(project.id))} />
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentThemePage;
