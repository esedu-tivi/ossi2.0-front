import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProjectStatus } from '@/types';

const STATUS_LABEL: Record<string, string> = {
  [ProjectStatus.Working]: 'Työn alla',
  [ProjectStatus.Rejected]: 'Odottaa korjauksia',
  [ProjectStatus.Returned]: 'Palautettu',
  [ProjectStatus.Accepted]: 'Hyväksytty',
};

/** The student's status of a project and the way to it: start it, or open it on the front page. */
const StudentProjectStatus = ({ projectId, status }: { projectId: string | number; status?: ProjectStatus | null }) => (
  <span className="flex shrink-0 items-center gap-2">
    {status && <Badge variant={status === ProjectStatus.Rejected ? 'destructive' : 'secondary'}>{STATUS_LABEL[status] ?? status}</Badge>}
    <Button asChild size="sm" variant={status ? 'outline' : 'default'}>
      <Link to={status ? `/studentdashboard?project=${projectId}` : `/studentdashboard?start=${projectId}`}>
        {status ? 'Avaa projekti' : 'Aloita projekti'}
      </Link>
    </Button>
  </span>
);

export default StudentProjectStatus;
