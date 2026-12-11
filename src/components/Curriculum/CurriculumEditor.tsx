// "Sisältöeditori" (/curriculum): a qualification's content as a whole, for admins. Above, the
// qualification; below, its units, the chosen unit's themes and the chosen theme's projects
// side by side, and the chosen theme or project edited (and previewed) beside them. Each list
// marks what is missing: units without themes, themes without projects, projects without
// osaamiset, and osaamiset no active project gives. Themes and projects are put in order by
// dragging. One "Tallenna" above (or Ctrl/Cmd+S) saves everything not saved yet: the theme or
// project being edited and the new orders, so that the students following them are told once.
// The choices are in the address, so the back button and a shared link work.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { DragDropContext, Draggable, Droppable, type DraggableProvidedDragHandleProps, type DraggableProvidedDraggableProps, type DropResult } from '@hello-pangea/dnd';
import { AlertTriangle, ChevronRight, GripVertical, Plus, Save, Search, Undo2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { GET_QUALIFICATIONS } from '@/graphql/GetQualifications';
import { GET_CURRICULUM_TREE, UPDATE_PART_PROJECT_ORDER } from '@/graphql/CurriculumTree';
import { UPDATE_PART_ORDER } from '@/graphql/UpdatePartOrder';
import { PartEditForm } from '@/components/Routes/EditPart';
import { ProjectEditForm } from '@/components/Routes/EditProject';
import { PROJECT_TYPE_LABEL } from '@/lib/project-types';
import type { ProjectType } from '@/types';
import { cn } from '@/lib/utils';
import {
  partGaps, partHasGaps, projectHasNoCompetences, qualificationGaps, unitGaps, unitHasGaps,
  searchTree, searchWords,
  type TreePart, type TreeProject, type TreeUnit,
} from '@/lib/curriculum-gaps';
import { QualificationOverview, UnitOverview } from './CurriculumOverview';

interface QualificationOption {
  id: string | number;
  name: string | null;
  diaarinumero: string | null;
}

type Selection = { unit?: string | null; part?: string | null; project?: string | null; q?: string | null };
type OrderResult = { success: boolean; message: string | null };

/** The items in the order of the ids, when given. */
function inOrder<T extends { id: number | string }>(items: T[], ids: string[] | undefined): T[] {
  if (!ids) return items;
  const byId = new Map(items.map(item => [String(item.id), item]));
  const ordered = ids.map(id => byId.get(id)).filter((item): item is T => !!item);
  // Anything not in the order (e.g. added meanwhile) last.
  return [...ordered, ...items.filter(item => !ids.includes(String(item.id)))];
}

function moved(ids: string[], from: number, to: number) {
  const next = [...ids];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

const DragHandle = ({ props, name }: { props: DraggableProvidedDragHandleProps | null | undefined; name: string }) => (
  <span
    {...props}
    aria-label={`Siirrä: ${name}`}
    title="Muuta järjestystä vetämällä (tai välilyönnillä ja nuolinäppäimillä)"
    className="mt-1.5 shrink-0 cursor-grab rounded p-0.5 text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
  >
    <GripVertical className="size-4" aria-hidden />
  </span>
);

/** A new order in a column, saved with the "Tallenna" above. */
function OrderBar({ onCancel, saving }: { onCancel: () => void; saving: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1 border-b bg-amber-50 px-3 py-1.5 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
      <span className="mr-auto"><strong>Järjestys muuttunut.</strong> Tallenna ylhäältä.</span>
      <Button size="sm" variant="ghost" className="h-7" onClick={onCancel} disabled={saving}>Peru</Button>
    </div>
  );
}

const GapBadge = ({ children, title }: { children: ReactNode; title?: string }) => (
  <Badge className="gap-1 bg-amber-100 text-amber-900" title={title}>
    <AlertTriangle className="size-3" aria-hidden /> {children}
  </Badge>
);

const MutedBadge = ({ children }: { children: ReactNode }) => (
  <Badge variant="outline" className="text-muted-foreground">{children}</Badge>
);

function Column({ title, count, action, notice, children, className }: { title: string; count?: number | string; action?: ReactNode; notice?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('flex min-h-0 flex-col rounded-lg border bg-card', className)}>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {count !== undefined && <span className="text-xs text-muted-foreground">{count}</span>}
        <div className="ml-auto">{action}</div>
      </div>
      {notice}
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">{children}</div>
    </section>
  );
}

interface ItemProps {
  selected: boolean;
  onSelect: () => void;
  muted?: boolean;
  children: ReactNode;
  badges?: ReactNode;
  /** For dragging: the handle, and the list item's ref and props. */
  handle?: ReactNode;
  liRef?: (element: HTMLElement | null) => void;
  liProps?: DraggableProvidedDraggableProps;
}

function Item({ selected, onSelect, muted, children, badges, handle, liRef, liProps }: ItemProps) {
  return (
    <li ref={liRef} {...liProps} className="flex items-start gap-0.5 rounded-md bg-card">
      {handle}
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex min-w-0 flex-1 items-start gap-1 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
          selected && 'bg-primary/10 font-medium hover:bg-primary/15',
          muted && 'text-muted-foreground',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words">{children}</span>
          {badges && <span className="mt-1 flex flex-wrap gap-1">{badges}</span>}
        </span>
        <ChevronRight className={cn('mt-0.5 size-4 shrink-0 text-muted-foreground', !selected && 'opacity-0')} aria-hidden />
      </button>
    </li>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-2 py-1.5 text-sm text-muted-foreground">{children}</p>;

export default function CurriculumEditor() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addAlert } = useAlerts();
  const [params, setParams] = useSearchParams();
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [search, setSearch] = useState('');
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<Selection | null>(null);
  // Remounts the form, e.g. after saving, so that it starts from the saved values.
  const [formKey, setFormKey] = useState(0);
  // A new order of a unit's themes or a theme's projects, not saved yet.
  const [partOrder, setPartOrder] = useState<{ unitId: string; ids: string[] } | null>(null);
  const [projectOrder, setProjectOrder] = useState<{ partId: string; ids: string[] } | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // The open form's save, for the "Tallenna" above; while everything is saved the form does not tell of its save.
  const formSaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const quietRef = useRef(false);
  const [updatePartOrder] = useMutation<{ updatePartOrder: OrderResult }>(UPDATE_PART_ORDER);
  const [updateProjectOrder] = useMutation<{ updatePartProjectOrder: OrderResult }>(UPDATE_PART_PROJECT_ORDER);

  const { data: qualificationsData, loading: qualificationsLoading } = useQuery<{ qualifications: QualificationOption[] | null }>(GET_QUALIFICATIONS);
  const qualifications = qualificationsData?.qualifications ?? [];
  const qualificationId = params.get('q') ?? (qualifications[0] ? String(qualifications[0].id) : null);

  const { data, loading, error } = useQuery<{ qualification: { id: string; name: string | null; units: TreeUnit[] } | null }>(GET_CURRICULUM_TREE, {
    variables: { id: qualificationId },
    skip: !qualificationId,
    fetchPolicy: 'cache-and-network',
  });
  const units = useMemo(() => data?.qualification?.units ?? [], [data]);

  const unit = units.find(u => String(u.id) === params.get('unit')) ?? null;
  const part = unit?.parts.find(p => String(p.id) === params.get('part')) ?? null;
  const project = part?.projects.find(p => String(p.id) === params.get('project')) ?? null;
  const unitParts = unit ? inOrder(unit.parts, partOrder?.unitId === String(unit.id) ? partOrder.ids : undefined) : [];
  const partProjects = part ? inOrder(part.projects, projectOrder?.partId === String(part.id) ? projectOrder.ids : undefined) : [];
  const unsaved = dirty || partOrder !== null || projectOrder !== null;

  // A theme or project being edited is not lost by closing or reloading the page by mistake.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const apply = useCallback((next: Selection) => {
    const values: Record<string, string> = {};
    const q = next.q !== undefined ? next.q : qualificationId;
    if (q) values.q = q;
    for (const key of ['unit', 'part', 'project'] as const) {
      const value = next[key];
      if (value) values[key] = value;
    }
    const sameQualification = q === qualificationId;
    setPartOrder(order => order && sameQualification && next.unit === order.unitId ? order : null);
    setProjectOrder(order => order && sameQualification && next.part === order.partId ? order : null);
    setDirty(false);
    setParams(values);
  }, [qualificationId, setParams]);

  /** Opens another choice; when it would lose unsaved changes only after confirming. */
  const select = (next: Selection) => {
    const sameQualification = (next.q !== undefined ? next.q : qualificationId) === qualificationId;
    const losesPartOrder = partOrder !== null && !(sameQualification && next.unit === partOrder.unitId);
    const losesProjectOrder = projectOrder !== null && !(sameQualification && next.part === projectOrder.partId);
    if (dirty || losesPartOrder || losesProjectOrder) setPending(next);
    else apply(next);
  };

  const moveParts = (result: DropResult) => {
    if (!unit || !result.destination || result.destination.index === result.source.index) return;
    const ids = moved(unitParts.map(p => String(p.id)), result.source.index, result.destination.index);
    setPartOrder(ids.join() === unit.parts.map(p => String(p.id)).join() ? null : { unitId: String(unit.id), ids });
  };

  const moveProjects = (result: DropResult) => {
    if (!part || !result.destination || result.destination.index === result.source.index) return;
    const ids = moved(partProjects.map(p => String(p.id)), result.source.index, result.destination.index);
    setProjectOrder(ids.join() === part.projects.map(p => String(p.id)).join() ? null : { partId: String(part.id), ids });
  };

  /** Saves a new order: the tree is fetched again before the order is let go of. */
  const saveOrder = async (what: 'parts' | 'projects') => {
    try {
      const options = { refetchQueries: ['CurriculumTree'], awaitRefetchQueries: true };
      const result = what === 'parts'
        ? (await updatePartOrder({ variables: { unitId: partOrder!.unitId, partOrder: partOrder!.ids }, ...options })).data?.updatePartOrder
        : (await updateProjectOrder({ variables: { partId: projectOrder!.partId, projectOrder: projectOrder!.ids }, ...options })).data?.updatePartProjectOrder;
      if (!result?.success) {
        addAlert(result?.message ?? 'Järjestyksen tallennus epäonnistui.', 'error');
        return false;
      }
      if (what === 'parts') {
        setPartOrder(null);
      } else {
        // The theme's form shows its projects in order: it starts again from the saved one.
        if (part && !project && String(part.id) === projectOrder!.partId) setFormKey(key => key + 1);
        setProjectOrder(null);
      }
      return true;
    } catch (err) {
      addAlert(err instanceof Error ? err.message : 'Järjestyksen tallennus epäonnistui.', 'error');
      return false;
    }
  };

  const unsavedNames = [
    dirty && (project ? 'projekti' : 'teema'),
    partOrder && 'teemojen järjestys',
    projectOrder && 'projektien järjestys',
  ].filter((name): name is string => !!name);

  /**
   * Saves everything not saved yet. The form first: it saves the theme's projects in its own
   * order, so a new order of them is saved after it. Stops at the first failure, which is told.
   */
  const saveAll = async () => {
    if (savingAll) return;
    setSavingAll(true);
    quietRef.current = true;
    const done: string[] = [];
    try {
      if (dirty && formSaveRef.current) {
        if (!(await formSaveRef.current())) return;
        done.push(project ? 'projekti' : 'teema');
      }
      if (partOrder) {
        if (!(await saveOrder('parts'))) return;
        done.push('teemojen järjestys');
      }
      if (projectOrder) {
        if (!(await saveOrder('projects'))) return;
        done.push('projektien järjestys');
      }
    } finally {
      quietRef.current = false;
      setSavingAll(false);
      if (done.length) addAlert(`Tallennettu: ${done.join(', ')}.`, 'success');
    }
  };

  const discardAll = () => {
    setConfirmDiscard(false);
    setPartOrder(null);
    setProjectOrder(null);
    setDirty(false);
    setFormKey(key => key + 1);
  };

  const saveAllRef = useRef(saveAll);
  saveAllRef.current = saveAll;
  // Ctrl+S (Cmd+S on a Mac) saves, as in other editors.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveAllRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectUnit = (u: TreeUnit) => select({ unit: String(u.id) });
  const selectPart = (p: TreePart) => select({ unit: String(unit!.id), part: String(p.id) });
  const selectProject = (p: TreeProject, inPart: TreePart | null = part, inUnit: TreeUnit | null = unit) =>
    select({ unit: String(inUnit!.id), part: String(inPart!.id), project: String(p.id) });

  const returnTo = `${location.pathname}${location.search}`;
  const newPart = () => navigate('/qualificationunitparts/new', {
    state: { parentQualificationUnit: { id: unit!.id, name: unit!.name }, returnTo },
  });
  const newProject = () => navigate('/teacherprojects/new', {
    state: { includedInParts: [{ id: part!.id, name: part!.name }], returnTo },
  });

  const saved = (what: string) => {
    if (!quietRef.current) addAlert(`${what} tallennettiin.`, 'success');
    setDirty(false);
    setFormKey(key => key + 1);
  };
  const discard = () => {
    setDirty(false);
    setFormKey(key => key + 1);
  };

  const words = searchWords(search);
  const found = searchTree(words);
  // While searching or with only the gaps shown the lists are not whole, so they are not put in order then.
  const filtered = onlyGaps || words.length > 0;
  const shownUnits = found.units(onlyGaps ? units.filter(unitHasGaps) : units);
  const shownParts = unit ? found.parts(unit, onlyGaps ? unitParts.filter(partHasGaps) : unitParts) : [];
  const shownProjects = unit && part ? found.projects(unit, part, onlyGaps ? partProjects.filter(projectHasNoCompetences) : partProjects) : [];
  /** "shown/all" while filtering, otherwise the number. */
  const countOf = (shown: number, all: number) => filtered ? `${shown}/${all}` : all;
  const emptyText = (whole: string) => words.length > 0 ? 'Haulla ei löytynyt.' : onlyGaps ? 'Ei puutteita.' : whole;
  const totals = qualificationGaps(units);

  return (
    <div className="flex flex-col gap-3 md:h-[calc(100svh-6.5rem)]">
      <div className="flex flex-wrap items-start gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Sisältöeditori</h1>
          <p className="text-sm text-muted-foreground">Tutkinnon osat, teemat ja projektit yhdessä näkymässä. Puutteet on merkitty keltaisella.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <p role="status" className={cn('text-sm', unsaved ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
            {unsaved ? `Tallentamatta: ${unsavedNames.join(', ')}` : 'Kaikki muutokset on tallennettu'}
          </p>
          <Button variant="outline" onClick={() => setConfirmDiscard(true)} disabled={!unsaved || savingAll}>
            <Undo2 className="size-4" /> Hylkää muutokset
          </Button>
          <Button onClick={() => void saveAll()} disabled={!unsaved || savingAll} title="Tallentaa kaikki muutokset (Ctrl+S)">
            <Save className="size-4" /> {savingAll ? 'Tallennetaan...' : 'Tallenna'}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
          <div className="w-[30rem] max-w-full">
            <Label htmlFor="curriculum-qualification" className="sr-only">Tutkinto</Label>
            <Select
              value={qualificationId ?? undefined}
              onValueChange={q => select({ q })}
              disabled={qualificationsLoading || qualifications.length === 0}
            >
              <SelectTrigger id="curriculum-qualification" className="w-full" aria-label="Tutkinto">
                <SelectValue placeholder={qualificationsLoading ? 'Haetaan tutkintoja...' : 'Valitse tutkinto'} />
              </SelectTrigger>
              <SelectContent>
                {qualifications.map(q => (
                  <SelectItem key={q.id} value={String(q.id)}>
                    {q.name ?? 'Nimetön tutkinto'}{q.diaarinumero ? ` (${q.diaarinumero})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="relative w-80 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') setSearch(''); }}
              placeholder="Hae tutkinnon osaa, teemaa tai projektia..."
              aria-label="Hae tutkinnon osaa, teemaa tai projektia"
              className="pl-9 pr-8"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Tyhjennä haku"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="only-gaps" checked={onlyGaps} onCheckedChange={checked => setOnlyGaps(checked === true)} />
            <Label htmlFor="only-gaps" className="font-normal">Näytä vain puutteelliset</Label>
          </div>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">Tutkinnon haku epäonnistui: {error.message}</p>}
      {!qualificationsLoading && qualifications.length === 0 && (
        <p className="text-sm text-muted-foreground">Tutkintoja ei ole vielä tuotu. Tuo ne Tutkinnot-sivulla.</p>
      )}

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[minmax(13rem,16rem)_minmax(13rem,16rem)_minmax(13rem,16rem)_minmax(0,1fr)]">
        <Column title="Tutkinnon osat" count={countOf(shownUnits.length, units.length)} className="max-h-[50vh] md:max-h-none">
          {loading && !data && <Empty>Haetaan...</Empty>}
          {data && shownUnits.length === 0 && <Empty>{emptyText(units.length > 0 ? 'Ei puutteita.' : 'Tutkinnossa ei ole tutkinnon osia.')}</Empty>}
          <ul aria-label="Tutkinnon osat">
            {shownUnits.map(u => {
              const gaps = unitGaps(u);
              return (
                <Item
                  key={u.id}
                  selected={unit?.id === u.id}
                  onSelect={() => selectUnit(u)}
                  muted={!gaps.inUse}
                  badges={<>
                    {!gaps.inUse && <MutedBadge>Ei käytössä</MutedBadge>}
                    {u.isLocal && <MutedBadge>Paikallinen</MutedBadge>}
                    {gaps.noParts && <GapBadge>Ei teemoja</GapBadge>}
                    {!gaps.noParts && gaps.uncovered.length > 0 && (
                      <GapBadge title="Osaamiset, joita mikään aktiivinen projekti ei kerrytä">
                        {gaps.uncovered.length}/{gaps.requirements.length} osaamista ilman projektia
                      </GapBadge>
                    )}
                  </>}
                >
                  {u.name}
                </Item>
              );
            })}
          </ul>
        </Column>

        <Column
          title="Teemat"
          count={unit ? countOf(shownParts.length, unit.parts.length) : undefined}
          className="max-h-[50vh] md:max-h-none"
          notice={partOrder && unit && partOrder.unitId === String(unit.id) && (
            <OrderBar onCancel={() => setPartOrder(null)} saving={savingAll} />
          )}
          action={unit && (
            <Button size="sm" variant="ghost" onClick={newPart} title={`Uusi teema tutkinnon osaan ${unit.name}`}>
              <Plus className="size-4" /> Uusi
            </Button>
          )}
        >
          {!unit && <Empty>Valitse tutkinnon osa.</Empty>}
          {unit && shownParts.length === 0 && <Empty>{unit.parts.length > 0 ? emptyText('') : 'Tutkinnon osassa ei ole teemoja.'}</Empty>}
          <DragDropContext onDragEnd={moveParts}>
            <Droppable droppableId="curriculum-parts">
              {list => (
                <ul aria-label="Teemat" ref={list.innerRef} {...list.droppableProps}>
                  {shownParts.map((p, index) => {
                    const gaps = partGaps(p);
                    return (
                      <Draggable key={p.id} draggableId={`part-${p.id}`} index={index} isDragDisabled={filtered}>
                        {drag => (
                          <Item
                            liRef={drag.innerRef}
                            liProps={drag.draggableProps}
                            handle={!filtered && <DragHandle props={drag.dragHandleProps} name={p.name} />}
                            selected={part?.id === p.id}
                            onSelect={() => selectPart(p)}
                            badges={<>
                              {gaps.noProjects && <GapBadge>Ei projekteja</GapBadge>}
                              {gaps.projectsWithoutCompetences > 0 && <GapBadge>{gaps.projectsWithoutCompetences} ilman osaamisia</GapBadge>}
                            </>}
                          >
                            {p.name}
                          </Item>
                        )}
                      </Draggable>
                    );
                  })}
                  {list.placeholder}
                </ul>
              )}
            </Droppable>
          </DragDropContext>
        </Column>

        <Column
          title="Projektit"
          count={part ? countOf(shownProjects.length, part.projects.length) : undefined}
          className="max-h-[50vh] md:max-h-none"
          notice={projectOrder && part && projectOrder.partId === String(part.id) && (
            <OrderBar onCancel={() => setProjectOrder(null)} saving={savingAll} />
          )}
          action={part && (
            <Button size="sm" variant="ghost" onClick={newProject} title={`Uusi projekti teemaan ${part.name}`}>
              <Plus className="size-4" /> Uusi
            </Button>
          )}
        >
          {!part && <Empty>Valitse teema.</Empty>}
          {part && shownProjects.length === 0 && <Empty>{part.projects.length > 0 ? emptyText('') : 'Teemassa ei ole projekteja.'}</Empty>}
          <DragDropContext onDragEnd={moveProjects}>
            <Droppable droppableId="curriculum-projects">
              {list => (
                <ol aria-label="Projektit" ref={list.innerRef} {...list.droppableProps}>
                  {shownProjects.map((p, index) => (
                    <Draggable key={p.id} draggableId={`project-${p.id}`} index={index} isDragDisabled={filtered}>
                      {drag => (
                        <Item
                          liRef={drag.innerRef}
                          liProps={drag.draggableProps}
                          handle={!filtered && <DragHandle props={drag.dragHandleProps} name={p.name} />}
                          selected={project?.id === p.id}
                          onSelect={() => selectProject(p)}
                          muted={!p.isActive}
                          badges={<>
                            {p.type !== 'NORMAL' && <MutedBadge>{PROJECT_TYPE_LABEL[p.type as ProjectType] ?? p.type}</MutedBadge>}
                            {!p.isActive && <MutedBadge>Ei aktiivinen</MutedBadge>}
                            {projectHasNoCompetences(p) && <GapBadge>Ei osaamisia</GapBadge>}
                          </>}
                        >
                          {p.name}
                        </Item>
                      )}
                    </Draggable>
                  ))}
                  {list.placeholder}
                </ol>
              )}
            </Droppable>
          </DragDropContext>
        </Column>

        <section aria-label="Muokkaus" className="min-h-0 overflow-y-auto rounded-lg border bg-card p-4">
          {project ? (
            <ProjectEditForm
              key={`project-${project.id}-${formKey}`}
              projectId={String(project.id)}
              embedded
              saveRef={formSaveRef}
              onDirtyChange={setDirty}
              onSaved={() => saved('Projekti')}
              onCancel={discard}
            />
          ) : part ? (
            <PartEditForm
              key={`part-${part.id}-${formKey}`}
              partId={String(part.id)}
              embedded
              saveRef={formSaveRef}
              onDirtyChange={setDirty}
              onSaved={() => saved('Teema')}
              onCancel={discard}
            />
          ) : unit ? (
            <UnitOverview unit={unit} onOpenProject={(p, inPart) => selectProject(p, inPart, unit)} />
          ) : data ? (
            <QualificationOverview name={data.qualification?.name ?? ''} totals={totals} />
          ) : null}
        </section>
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        title="Hylätäänkö kaikki tallentamattomat muutokset?"
        description={`Tallentamatta: ${unsavedNames.join(', ')}. Hylkäämistä ei voi perua.`}
        confirmText="Hylkää muutokset"
        cancelText="Jatka muokkausta"
        onConfirm={discardAll}
        onCancel={() => setConfirmDiscard(false)}
      />

      <ConfirmDialog
        open={pending !== null}
        title="Hylätäänkö tallentamattomat muutokset?"
        description="Teeman tai projektin muutokset tai uusi järjestys on tallentamatta. Jos jatkat, ne menetetään."
        confirmText="Hylkää muutokset"
        cancelText="Jatka muokkausta"
        onConfirm={() => { const next = pending; setPending(null); if (next) apply(next); }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
