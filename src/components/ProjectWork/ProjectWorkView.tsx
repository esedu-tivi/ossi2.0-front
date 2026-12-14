// Projektit > Työn alla: the projects the students are doing, the most late first. A project opens
// to its students (a group work to its teams). Filtered by the students' group, a search and late.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { ChevronRight } from 'lucide-react';
import ProjectTypeIcon from '@/components/common/ProjectTypeIcon';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { GET_GROUP_OPTIONS, GET_PROJECT_WORK } from '@/graphql/ProjectWork';
import { useRememberedState } from '@/hooks/useRememberedState';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';
import ProjectWorkTable from './ProjectWorkTable';
import { byProject, isLate, matchesSearch, type Work } from './project-work';

const ALL = 'all';

export default function ProjectWorkView() {
  const [groupId, setGroupId] = useRememberedState('projectWork:group', ALL);
  const [onlyLate, setOnlyLate] = useRememberedState('projectWork:onlyLate', false);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const { data: groupData } = useQuery<{ studentGroups: { studentGroups: { id: string; groupId: string }[] | null } | null }>(GET_GROUP_OPTIONS);
  const { data, loading, error } = useQuery<{ projectWork: { success: boolean; message: string | null; work: Work[] | null } }>(
    GET_PROJECT_WORK, { variables: { groupId: groupId === ALL ? null : groupId }, fetchPolicy: 'cache-and-network' });

  const groups = [...(groupData?.studentGroups?.studentGroups ?? [])].sort((a, b) => a.groupId.localeCompare(b.groupId, 'fi'));
  const { holidays } = useSchoolHolidays();
  const now = useMemo(() => new Date(), []);
  const all = data?.projectWork?.work ?? [];
  const works = all.filter(w => matchesSearch(w, search) && (!onlyLate || isLate(w, now, holidays)));
  const projects = byProject(works, now, holidays);
  const students = new Set(works.map(w => w.studentId)).size;
  const late = works.filter(w => isLate(w, now, holidays)).length;
  const toggle = (id: string) => setOpen(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label htmlFor="work-group">Ryhmä</Label>
          <Select value={groupId} onValueChange={setGroupId}>
            <SelectTrigger id="work-group" className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Kaikki ryhmät</SelectItem>
              {groups.map(g => <SelectItem key={g.id} value={String(g.id)}>{g.groupId}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="work-search">Haku</Label>
          <Input id="work-search" className="w-64" placeholder="Projekti tai opiskelija" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Label className="flex items-center gap-2 pb-2 font-normal">
          <Switch checked={onlyLate} onCheckedChange={setOnlyLate} aria-label="Vain myöhässä olevat" /> Vain myöhässä olevat
        </Label>
      </div>

      {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
      {data && !data.projectWork.success && <p className="text-sm text-destructive">{data.projectWork.message}</p>}
      {loading && !data && <p className="text-sm text-muted-foreground">Haetaan projekteja...</p>}

      {data?.projectWork.success && (
        <p className="text-sm text-muted-foreground" role="status">
          {projects.length} {projects.length === 1 ? 'projekti' : 'projektia'} työn alla, {students} {students === 1 ? 'opiskelija' : 'opiskelijaa'}
          {late > 0 && <span className="font-medium text-destructive"> · {late} myöhässä</span>}
        </p>
      )}
      {data?.projectWork.success && projects.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {all.length === 0 ? 'Kukaan ei tee projekteja juuri nyt.' : onlyLate ? 'Ei myöhässä olevia projekteja.' : 'Haulla ei löytynyt projekteja.'}
        </p>
      )}

      <div className="space-y-2">
        {projects.map(project => (
          <Card key={project.projectId} className="gap-0 py-0">
            <Collapsible open={open.has(project.projectId)} onOpenChange={() => toggle(project.projectId)}>
              <div className="flex items-center gap-2 px-4 py-3">
                <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`${project.projectName}: tekijät`}>
                  <ChevronRight className={`size-4 shrink-0 transition-transform ${open.has(project.projectId) ? 'rotate-90' : ''}`} aria-hidden />
                  <ProjectTypeIcon type={project.projectType} />
                  <span className="truncate font-medium">{project.projectName}</span>
                </CollapsibleTrigger>
                <span className="text-sm text-muted-foreground whitespace-nowrap">
                  {project.works.length} {project.works.length === 1 ? 'tekijä' : 'tekijää'}
                </span>
                {project.late > 0 && <Badge variant="destructive">{project.late} myöhässä</Badge>}
                {project.waiting > 0 && <Badge variant="secondary">{project.waiting} odottaa arviointia</Badge>}
                <Link to={`/teacherprojects/${project.projectId}`} className="text-sm text-primary underline-offset-4 hover:underline whitespace-nowrap">Projektin tiedot</Link>
              </div>
              <CollapsibleContent>
                <CardContent className="border-t px-4 pb-3">
                  <ProjectWorkTable works={project.works} now={now} holidays={holidays} />
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        ))}
      </div>
    </div>
  );
}
