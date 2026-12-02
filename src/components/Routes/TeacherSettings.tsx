// The teacher's settings (issue #52): the groups, projects and tags the teacher follows.
// They decide which returns are in the teacher's projects to review and who is notified
// of a return.

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAlerts } from '@/context/use-alerts';
import {
  GET_MY_ID,
  GET_TEACHER_SETTINGS,
  UPDATE_STUDENT_GROUP_ASSIGNS,
  UPDATE_TEACHING_PROJECT_ASSIGNS,
} from '@/graphql/TeacherSettings';
import { UPDATE_TAG_ASSIGNS } from '@/graphql/UpdateTagAssigns';
import { matchesSearch } from '@/components/LegacyOssi/legacy-search';

interface Option {
  /** The value saved: a group's name, or a project's or tag's id. */
  id: string;
  label: string;
  detail?: string;
}

type Response = { success: boolean; message: string | null } | null | undefined;

interface Settings {
  assignedStudentGroups: { studentGroups: { id: string; groupId: string }[] } | null;
  assignedTeachingProjects: { assignedProjects: { id: string }[] } | null;
  assignedTags: { tags: { id: number }[] } | null;
  studentGroups: { studentGroups: { id: string; groupId: string; studentCount: number | null }[] | null } | null;
  projects: { projects: { id: string; name: string; isActive: boolean; tags: { id: number }[] }[] | null } | null;
  projectTags: { projectTags: { id: number; name: string }[] | null } | null;
}

const FollowSection = ({ title, description, options, followed, onSave }: {
  title: string;
  description: string;
  options: Option[];
  followed: string[];
  onSave: (assign: string[], unassign: string[]) => Promise<Response>;
}) => {
  const { addAlert } = useAlerts();
  const [selected, setSelected] = useState<Set<string>>(new Set(followed));
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const followedKey = followed.join('|');
  useEffect(() => setSelected(new Set(followedKey ? followedKey.split('|') : [])), [followedKey]);

  const assign = [...selected].filter(id => !followed.includes(id));
  const unassign = followed.filter(id => !selected.has(id));
  const changed = assign.length + unassign.length > 0;

  // Followed first, then by name; the order is kept while choosing.
  const sorted = useMemo(() => [...options].sort((a, b) =>
    Number(followed.includes(b.id)) - Number(followed.includes(a.id)) || a.label.localeCompare(b.label, 'fi')),
  [options, followed]);
  const shown = sorted.filter(option => matchesSearch(search, option.label, option.detail));

  const toggle = (id: string, checked: boolean) => setSelected(prev => {
    const next = new Set(prev);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  const save = async () => {
    setSaving(true);
    try {
      const response = await onSave(assign, unassign);
      if (response?.success) addAlert(`${title}: muutokset tallennettu.`, 'success');
      else addAlert(response?.message ?? 'Tallennus epäonnistui.', 'error');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title} <span className="text-sm font-normal text-muted-foreground">· seuraat {selected.size}</span></CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae" aria-label={`Hae: ${title}`} className="pl-9" />
        </div>
        <ul className="max-h-80 space-y-1 overflow-y-auto rounded-md border p-2">
          {shown.length === 0 && <li className="p-2 text-sm text-muted-foreground">Ei hakutuloksia.</li>}
          {shown.map(option => (
            <li key={option.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 text-sm hover:bg-accent">
                <Checkbox checked={selected.has(option.id)} onCheckedChange={checked => toggle(option.id, checked === true)} />
                <span className="min-w-0 flex-1">{option.label}</span>
                {option.detail && <span className="shrink-0 text-xs text-muted-foreground">{option.detail}</span>}
              </label>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={save} disabled={!changed || saving}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
          {changed && (
            <>
              <Button variant="ghost" onClick={() => setSelected(new Set(followed))} disabled={saving}>Peru muutokset</Button>
              <span className="text-sm text-muted-foreground">
                {assign.length > 0 && `+${assign.length} `}{unassign.length > 0 && `−${unassign.length}`}
              </span>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

const TeacherSettings = () => {
  const { data: me } = useQuery<{ me: { user: { id: string } | null } | null }>(GET_MY_ID);
  const teacherId = me?.me?.user?.id;
  const { data, loading, error } = useQuery<Settings>(GET_TEACHER_SETTINGS, { variables: { teacherId }, skip: !teacherId, fetchPolicy: 'network-only' });
  const refetchQueries = [GET_TEACHER_SETTINGS];
  const [updateGroups] = useMutation<{ updateStudentGroupAssigns: Response }>(UPDATE_STUDENT_GROUP_ASSIGNS, { refetchQueries, awaitRefetchQueries: true });
  const [updateProjects] = useMutation<{ updateTeachingProjectAssigns: Response }>(UPDATE_TEACHING_PROJECT_ASSIGNS, { refetchQueries, awaitRefetchQueries: true });
  const [updateTags] = useMutation<{ updateTagAssigns: Response }>(UPDATE_TAG_ASSIGNS, { refetchQueries, awaitRefetchQueries: true });

  if (error) return <p className="p-4 text-destructive">Asetusten haku epäonnistui: {error.message}</p>;
  if (loading || !data) return <p className="p-4 text-muted-foreground">Haetaan asetuksia...</p>;

  const projects = data.projects?.projects ?? [];
  const projectsWithTag = (tagId: number) => projects.filter(project => project.tags.some(tag => tag.id === tagId)).length;

  const groups: Option[] = (data.studentGroups?.studentGroups ?? []).map(group => ({
    id: group.groupId, label: group.groupId, detail: `${group.studentCount ?? 0} ${group.studentCount === 1 ? 'opiskelija' : 'opiskelijaa'}`,
  }));
  const projectOptions: Option[] = projects.map(project => ({
    id: String(project.id), label: project.name, detail: project.isActive ? undefined : 'ei aktiivinen',
  }));
  const tags: Option[] = (data.projectTags?.projectTags ?? []).map(tag => {
    const count = projectsWithTag(tag.id);
    return { id: String(tag.id), label: tag.name, detail: `${count} ${count === 1 ? 'projekti' : 'projektia'}` };
  });

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Asetukset</h1>
        <p className="text-sm text-muted-foreground">
          Valitse, mitä seuraat. Seuraamiesi ryhmien opiskelijoiden sekä seuraamiesi projektien ja tagien palautukset
          näkyvät etusivun Tarkistettavat palautukset -listassa, ja saat niistä ilmoituksen.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <FollowSection
          title="Ryhmät"
          description="Kaikkien ryhmän opiskelijoiden palautukset."
          options={groups}
          followed={(data.assignedStudentGroups?.studentGroups ?? []).map(group => group.groupId)}
          onSave={async (assign, unassign) => (await updateGroups({ variables: { userId: teacherId, assignGroupIds: assign, unassignGroupIds: unassign } })).data?.updateStudentGroupAssigns}
        />
        <FollowSection
          title="Projektit"
          description="Projektin palautukset opiskelijan ryhmästä riippumatta."
          options={projectOptions}
          followed={(data.assignedTeachingProjects?.assignedProjects ?? []).map(project => String(project.id))}
          onSave={async (assign, unassign) => (await updateProjects({ variables: { userId: teacherId, assignProjectIds: assign, unassignProjectIds: unassign } })).data?.updateTeachingProjectAssigns}
        />
        <FollowSection
          title="Tagit"
          description="Kaikkien tagin projektien palautukset."
          options={tags}
          followed={(data.assignedTags?.tags ?? []).map(tag => String(tag.id))}
          onSave={async (assign, unassign) => (await updateTags({ variables: { userId: teacherId, assignedTagIds: assign, unassignedTagIds: unassign } })).data?.updateTagAssigns}
        />
      </div>
    </div>
  );
};

export default TeacherSettings;
