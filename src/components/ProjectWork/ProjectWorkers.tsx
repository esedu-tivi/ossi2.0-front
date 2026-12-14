// A project's page: the students doing it now (a group work: its teams), with their deadlines.
import { useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GET_PROJECT_WORK } from '@/graphql/ProjectWork';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';
import ProjectWorkTable from './ProjectWorkTable';
import { isLate, type Work } from './project-work';

export default function ProjectWorkers({ projectId }: { projectId: string }) {
  const { data, error } = useQuery<{ projectWork: { success: boolean; message: string | null; work: Work[] | null } }>(
    GET_PROJECT_WORK, { variables: { projectId }, fetchPolicy: 'cache-and-network' });
  const { holidays } = useSchoolHolidays();
  const now = useMemo(() => new Date(), []);
  const works = data?.projectWork?.work ?? [];
  const late = works.filter(w => isLate(w, now, holidays)).length;
  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-5" /> Tekijät ({works.length})
          {late > 0 && <span className="font-normal text-destructive">· {late} myöhässä</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
        {data && !data.projectWork.success && <p className="text-sm text-destructive">{data.projectWork.message}</p>}
        {data?.projectWork.success && works.length === 0 && <p className="text-sm text-muted-foreground">Kukaan ei tee projektia juuri nyt.</p>}
        {works.length > 0 && <ProjectWorkTable works={works} now={now} holidays={holidays} />}
      </CardContent>
    </Card>
  );
}
