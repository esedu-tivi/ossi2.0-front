// The teacher's settings (issue #52): what the teacher follows. The kinds of things to follow
// are on the left, and the chosen kind's list on the right, where the teacher ticks what to
// follow. The returns of the followed groups' students and of the followed units', themes',
// projects' and tags' projects are in the teacher's projects to review, and the teacher is
// notified of them. The teacher is also notified of the changes of the followed units and themes.
// Choices not saved yet are kept when moving between the kinds.

import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, FolderKanban, Layers, Search, Tag, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAlerts } from '@/context/use-alerts';
import { cn } from '@/lib/utils';
import {
  GET_MY_ID,
  GET_TEACHER_SETTINGS,
  UPDATE_FOLLOWED_PART_ASSIGNS,
  UPDATE_STUDENT_GROUP_ASSIGNS,
  UPDATE_TEACHING_PROJECT_ASSIGNS,
  UPDATE_TEACHING_UNIT_ASSIGNS,
} from '@/graphql/TeacherSettings';
import { UPDATE_TAG_ASSIGNS } from '@/graphql/UpdateTagAssigns';
import { matchesSearch } from '@/components/LegacyOssi/legacy-search';

interface Option {
  /** The value saved: a group's name, or a unit's, theme's, project's or tag's id. */
  id: string;
  label: string;
  detail?: string;
  /** A heading the option is listed under, e.g. a theme's unit. */
  group?: string;
}

type Response = { success: boolean; message: string | null } | null | undefined;

interface Settings {
  assignedStudentGroups: { studentGroups: { id: string; groupId: string }[] } | null;
  assignedTeachingProjects: { assignedProjects: { id: string }[] } | null;
  assignedTags: { tags: { id: number }[] } | null;
  studentGroups: { studentGroups: { id: string; groupId: string; studentCount: number | null }[] | null } | null;
  projects: { projects: { id: string; name: string; isActive: boolean; tags: { id: number }[] }[] | null } | null;
  projectTags: { projectTags: { id: number; name: string }[] | null } | null;
  teachingQualificationUnits: { qualificationUnits: ({ id: string; name: string } | null)[] | null } | null;
  followedParts: { parts: { id: string }[] } | null;
  parts: { parts: { id: string; name: string | null; parentQualificationUnit: { id: string; name: string | null } | null }[] | null } | null;
}

type SectionKey = 'groups' | 'units' | 'themes' | 'projects' | 'tags';

interface Section {
  key: SectionKey;
  title: string;
  icon: ReactNode;
  description: string;
  options: Option[];
  followed: string[];
  save: (assign: string[], unassign: string[]) => Promise<Response>;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The list of one kind: search, all or only the followed, and the options to tick. */
const FollowList = ({ section, selected, onChange }: {
  section: Section;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) => {
  const [search, setSearch] = useState('');
  const [onlyFollowed, setOnlyFollowed] = useState(false);
  const { options, followed } = section;

  // Grouped lists keep their groups; others have the followed first. The order is kept while ticking.
  const sorted = useMemo(() => [...options].sort((a, b) =>
    (a.group ?? '').localeCompare(b.group ?? '', 'fi')
    || (a.group ? 0 : Number(followed.includes(b.id)) - Number(followed.includes(a.id)))
    || a.label.localeCompare(b.label, 'fi')),
  [options, followed]);
  const shown = sorted.filter(option => (!onlyFollowed || selected.has(option.id)) && matchesSearch(search, option.label, option.detail, option.group));

  const toggle = (id: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(id); else next.delete(id);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae" aria-label={`Hae: ${section.title}`} className="pl-9" />
        </div>
        <div className="flex rounded-md border p-0.5" role="group" aria-label="Näytä">
          {[false, true].map(value => (
            <Button
              key={String(value)}
              size="sm"
              variant={onlyFollowed === value ? 'secondary' : 'ghost'}
              aria-pressed={onlyFollowed === value}
              onClick={() => setOnlyFollowed(value)}
            >
              {value ? `Seuratut (${selected.size})` : `Kaikki (${options.length})`}
            </Button>
          ))}
        </div>
      </div>
      <ul className="max-h-[60vh] overflow-y-auto rounded-md border p-1" aria-label={section.title}>
        {shown.length === 0 && (
          <li className="p-3 text-sm text-muted-foreground">
            {options.length === 0 ? 'Ei vielä mitään seurattavaa.' : onlyFollowed && !search ? 'Et seuraa vielä mitään.' : 'Ei hakutuloksia.'}
          </li>
        )}
        {shown.map((option, index) => (
          <li key={option.id}>
            {option.group && option.group !== shown[index - 1]?.group && (
              <p className="px-2 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground first:pt-1">{option.group}</p>
            )}
            <label className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm hover:bg-accent">
              <Checkbox checked={selected.has(option.id)} onCheckedChange={checked => toggle(option.id, checked === true)} />
              <span className="min-w-0 flex-1">{option.label}</span>
              {option.detail && <span className="shrink-0 text-xs text-muted-foreground">{option.detail}</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};

const TeacherSettings = () => {
  const { addAlert } = useAlerts();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: me } = useQuery<{ me: { user: { id: string } | null } | null }>(GET_MY_ID);
  const teacherId = me?.me?.user?.id;
  const { data, loading, error } = useQuery<Settings>(GET_TEACHER_SETTINGS, { variables: { teacherId }, skip: !teacherId, fetchPolicy: 'network-only' });
  const refetchQueries = [GET_TEACHER_SETTINGS];
  const options = { refetchQueries, awaitRefetchQueries: true };
  const [updateGroups] = useMutation<{ updateStudentGroupAssigns: Response }>(UPDATE_STUDENT_GROUP_ASSIGNS, options);
  const [updateUnits] = useMutation<{ updateTeachingQualificationUnitAssigns: Response }>(UPDATE_TEACHING_UNIT_ASSIGNS, options);
  const [updateThemes] = useMutation<{ updateFollowedPartAssigns: Response }>(UPDATE_FOLLOWED_PART_ASSIGNS, options);
  const [updateProjects] = useMutation<{ updateTeachingProjectAssigns: Response }>(UPDATE_TEACHING_PROJECT_ASSIGNS, options);
  const [updateTags] = useMutation<{ updateTagAssigns: Response }>(UPDATE_TAG_ASSIGNS, options);

  // Choices not saved yet, by kind; none means as saved.
  const [drafts, setDrafts] = useState<Partial<Record<SectionKey, Set<string>>>>({});
  const [saving, setSaving] = useState(false);

  if (error) return <p className="p-4 text-destructive">Asetusten haku epäonnistui: {error.message}</p>;
  if (loading || !data) return <p className="p-4 text-muted-foreground">Haetaan asetuksia...</p>;

  const projects = data.projects?.projects ?? [];
  const parts = data.parts?.parts ?? [];
  const followedUnits = (data.teachingQualificationUnits?.qualificationUnits ?? []).filter((unit): unit is { id: string; name: string } => unit !== null);
  const followedUnitIds = followedUnits.map(unit => String(unit.id));

  // The units with themes, and the followed ones even without.
  const units = new Map<string, { name: string; themes: number }>();
  for (const unit of followedUnits) units.set(String(unit.id), { name: unit.name, themes: 0 });
  for (const part of parts) {
    const unit = part.parentQualificationUnit;
    if (!unit) continue;
    const known = units.get(String(unit.id));
    units.set(String(unit.id), { name: unit.name ?? known?.name ?? '', themes: (known?.themes ?? 0) + 1 });
  }

  const sections: Section[] = [
    {
      key: 'groups', title: 'Ryhmät', icon: <Users />,
      description: 'Kaikkien ryhmän opiskelijoiden palautukset.',
      options: (data.studentGroups?.studentGroups ?? []).map(group => ({
        id: group.groupId, label: group.groupId, detail: plural(group.studentCount ?? 0, 'opiskelija', 'opiskelijaa'),
      })),
      followed: (data.assignedStudentGroups?.studentGroups ?? []).map(group => group.groupId),
      save: async (assign, unassign) => (await updateGroups({ variables: { userId: teacherId, assignGroupIds: assign, unassignGroupIds: unassign } })).data?.updateStudentGroupAssigns,
    },
    {
      key: 'units', title: 'Tutkinnonosat', icon: <BookOpen />,
      description: 'Tutkinnonosan kaikkien teemojen projektien palautukset, ja ilmoitus, kun tutkinnonosan teemoja lisätään, muokataan, poistetaan tai järjestetään.',
      options: [...units].map(([id, unit]) => ({ id, label: unit.name, detail: plural(unit.themes, 'teema', 'teemaa') })),
      followed: followedUnitIds,
      save: async (assign, unassign) => (await updateUnits({ variables: { teacherId, assignQualificationUnitIds: assign, unassignQualificationUnitIds: unassign } })).data?.updateTeachingQualificationUnitAssigns,
    },
    {
      key: 'themes', title: 'Teemat', icon: <Layers />,
      description: 'Teeman projektien palautukset, ja ilmoitus, kun teemaa tai sen projekteja muokataan. Seuraamasi tutkinnonosan teemat ovat jo mukana.',
      options: parts.map(part => ({
        id: String(part.id),
        label: part.name ?? '',
        group: part.parentQualificationUnit?.name ?? 'Ei tutkinnonosaa',
        detail: part.parentQualificationUnit && followedUnitIds.includes(String(part.parentQualificationUnit.id)) ? 'tutkinnonosan kautta' : undefined,
      })),
      followed: (data.followedParts?.parts ?? []).map(part => String(part.id)),
      save: async (assign, unassign) => (await updateThemes({ variables: { teacherId, assignPartIds: assign, unassignPartIds: unassign } })).data?.updateFollowedPartAssigns,
    },
    {
      key: 'projects', title: 'Projektit', icon: <FolderKanban />,
      description: 'Projektin palautukset opiskelijan ryhmästä riippumatta.',
      options: projects.map(project => ({ id: String(project.id), label: project.name, detail: project.isActive ? undefined : 'ei aktiivinen' })),
      followed: (data.assignedTeachingProjects?.assignedProjects ?? []).map(project => String(project.id)),
      save: async (assign, unassign) => (await updateProjects({ variables: { userId: teacherId, assignProjectIds: assign, unassignProjectIds: unassign } })).data?.updateTeachingProjectAssigns,
    },
    {
      key: 'tags', title: 'Tagit', icon: <Tag />,
      description: 'Kaikkien tagin projektien palautukset.',
      options: (data.projectTags?.projectTags ?? []).map(tag => ({
        id: String(tag.id), label: tag.name,
        detail: plural(projects.filter(project => project.tags.some(t => t.id === tag.id)).length, 'projekti', 'projektia'),
      })),
      followed: (data.assignedTags?.tags ?? []).map(tag => String(tag.id)),
      save: async (assign, unassign) => (await updateTags({ variables: { userId: teacherId, assignedTagIds: assign, unassignedTagIds: unassign } })).data?.updateTagAssigns,
    },
  ];

  const active = sections.find(section => section.key === searchParams.get('section')) ?? sections[0];
  const selectedOf = (section: Section) => drafts[section.key] ?? new Set(section.followed);
  const changesOf = (section: Section) => {
    const selected = selectedOf(section);
    return {
      assign: [...selected].filter(id => !section.followed.includes(id)),
      unassign: section.followed.filter(id => !selected.has(id)),
    };
  };
  const changed = (section: Section) => {
    const { assign, unassign } = changesOf(section);
    return assign.length + unassign.length > 0;
  };
  const { assign, unassign } = changesOf(active);
  const reset = (key: SectionKey) => setDrafts(prev => ({ ...prev, [key]: undefined }));

  const save = async () => {
    setSaving(true);
    try {
      const response = await active.save(assign, unassign);
      if (response?.success) {
        reset(active.key);
        addAlert(`${active.title}: muutokset tallennettu.`, 'success');
      } else addAlert(response?.message ?? 'Tallennus epäonnistui.', 'error');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Asetukset</h1>
        <p className="text-sm text-muted-foreground">
          Valitse, mitä seuraat. Seuraamiesi asioiden palautukset näkyvät etusivun Tarkistettavat palautukset -listassa,
          ja saat niistä ilmoituksen. Seuraamiesi tutkinnonosien ja teemojen muutoksista saat myös ilmoituksen.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
        <nav aria-label="Seurattavat" className="flex gap-1 overflow-x-auto md:flex-col">
          {sections.map(section => {
            const isActive = section.key === active.key;
            return (
              <button
                key={section.key}
                onClick={() => setSearchParams(params => { params.set('section', section.key); return params; }, { replace: true })}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent [&_svg]:size-4 [&_svg]:shrink-0',
                  isActive && 'bg-accent font-semibold',
                )}
              >
                {section.icon}
                <span className="flex-1">{section.title}</span>
                {changed(section) && <span className="size-2 rounded-full bg-amber-500" title="Tallentamattomia muutoksia" aria-label="tallentamatta" />}
                <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-xs tabular-nums text-muted-foreground" aria-label={`seuraat ${selectedOf(section).size}`}>
                  {selectedOf(section).size}
                </span>
              </button>
            );
          })}
        </nav>
        <section aria-labelledby="follow-title" className="space-y-3 rounded-lg border p-4">
          <div className="space-y-1">
            <h2 id="follow-title" className="text-lg font-semibold">{active.title}</h2>
            <p className="text-sm text-muted-foreground">{active.description}</p>
          </div>
          <FollowList
            key={active.key}
            section={active}
            selected={selectedOf(active)}
            onChange={next => setDrafts(prev => ({ ...prev, [active.key]: next }))}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={save} disabled={!changed(active) || saving}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
            {changed(active) && (
              <>
                <Button variant="ghost" onClick={() => reset(active.key)} disabled={saving}>Peru muutokset</Button>
                <span className="text-sm text-muted-foreground">
                  {assign.length > 0 && `+${assign.length} `}{unassign.length > 0 && `−${unassign.length}`}
                </span>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default TeacherSettings;
