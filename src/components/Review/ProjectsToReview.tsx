// The teacher's returned projects to review on the front page (issue #37): the returns of
// the teacher's groups, of the projects the teacher teaches and of the tags the teacher
// follows, oldest first. A row opens the student's projects.

import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { daysAgo, formatMinutes } from '@/lib/worktime';
import { GET_PROJECTS_TO_REVIEW } from '@/graphql/ProjectsToReview';

interface ProjectToReview {
  student: { id: string; firstName: string; lastName: string; groupName: string | null };
  project: { id: string; name: string | null };
  themes: { id: string; name: string | null }[];
  returnedAt: string | null;
  worktimeMinutes: number;
}

const ProjectsToReview = () => {
  const { data, loading, error } = useQuery<{
    projectsToReview: { success: boolean; message: string | null; projects: ProjectToReview[] | null } | null;
  }>(GET_PROJECTS_TO_REVIEW, { fetchPolicy: 'cache-and-network' });

  const response = data?.projectsToReview;
  const projects = response?.projects ?? [];

  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" /> Tarkistettavat palautukset
          {projects.length > 0 && <Badge>{projects.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading && !data && <p className="text-sm text-muted-foreground">Haetaan palautuksia...</p>}
        {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
        {response && !response.success && <p className="text-sm text-destructive">{response.message ?? 'Haku epäonnistui.'}</p>}
        {response?.success && projects.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ei tarkistettavia palautuksia. Tässä näkyvät seuraamiesi ryhmien, projektien ja tagien palautukset.{' '}
            <Link to="/settings" className="text-primary underline-offset-4 hover:underline">Valitse seurattavat asetuksista</Link>.
          </p>
        )}
        {projects.length > 0 && (
          <ul className="divide-y rounded-md border">
            {projects.map(row => (
              <li key={`${row.student.id}-${row.project.id}`}>
                <Link
                  to={`/teacherdashboard/students/${row.student.id}?tab=projektit`}
                  className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {row.project.name}
                      {row.themes.length > 0 && <span className="font-normal text-muted-foreground"> · {row.themes.map(theme => theme.name).join(', ')}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {row.student.firstName} {row.student.lastName}
                      {row.student.groupName && ` · ${row.student.groupName}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-sm">
                    {row.returnedAt
                      ? <p title={new Date(row.returnedAt).toLocaleString('fi-FI')}>Palautettu {daysAgo(new Date(row.returnedAt))}</p>
                      : <p className="text-muted-foreground">Palautusaika ei tiedossa</p>}
                    <p className="text-muted-foreground">Työaikaa {formatMinutes(row.worktimeMinutes)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export default ProjectsToReview;
