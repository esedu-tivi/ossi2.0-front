// A theme for the student (issue #60): its description, materials and projects with the
// student's status. OSSI links to a theme ("/themes/<id>") open this page for a student.
import { useQuery } from '@apollo/client';
import { useParams } from 'react-router-dom';
import BackButton from '@/components/common/back-button';
import { ProjectStatus, StudentProject } from '@/types';
import { GET_QUALIFICATION_UNIT_PART_BY_ID } from '@/graphql/GetQualificationUnitPartById';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import ThemeView from './ThemeView';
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
      <ThemeView
        theme={{ ...theme, unitName: theme.parentQualificationUnit?.name, projects: theme.projects ?? [] }}
        statusOf={projectId => statusOf.get(projectId)}
      />
    </div>
  );
};

export default StudentThemePage;
