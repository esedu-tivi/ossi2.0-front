// Worktime on the student's front page (issue #47): the open projects, a reminder of open
// projects and internships without worktime, a quick entry for a project or general study time, and
// today's entries with the day's and week's totals.

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { Clock, Trash2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { addDays, dateInputValue, entryTargetName, formatMinutes, internshipReminderText, type InternshipReminder, startOfDay, startOfWeek, timeInputValue } from '@/lib/worktime';
import { richTextPreview } from '@/lib/rich-text';
import { isEditableStatus } from '@/lib/project-status';
import { isWorkdayLocked } from '@/components/InternshipDiary/diary-types';
import { ProjectStatus, StudentProject } from '@/types';
import { CREATE_WORKTIME_ENTRY } from '@/graphql/CreateWorktimeEntry';
import { DELETE_WORKTIME_ENTRY } from '@/graphql/DeleteWorktimeEntry';
import { GET_ASSIGNED_PROJECT } from '@/graphql/GetAssignedProject';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import { GET_WORKTIME_ENTRIES, GET_WORKTIME_REMINDERS } from '@/graphql/Worktime';

const GENERAL = 'general';

interface Entry {
  id: string;
  startDate: string;
  endDate: string;
  description: string | null;
  durationMinutes: number;
  project: { id: string; name: string | null } | null;
  /** A workday of an internship; the description is the diary text (HTML). */
  internship?: { id: string; workplaceName: string | null } | null;
  /** The job supervisor's decision on a workday; an approved one cannot be removed. */
  reviewStatus?: 'APPROVED' | 'REJECTED' | null;
}

interface Reminder {
  projectId: string;
  name: string | null;
  lastEntryAt: string | null;
  weekdaysWithoutWorktime: number;
}

type Response = { success: boolean; message: string | null } | null | undefined;

const time = (date: string) => new Date(date).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });

const emptyForm = (project: string) => ({
  project,
  date: dateInputValue(new Date()),
  start: '',
  end: timeInputValue(new Date()),
  description: '',
});

const WorktimeCard: React.FC<{ studentId: number; projects: StudentProject[] }> = ({ studentId, projects }) => {
  const { addAlert } = useAlerts();
  const openProjects = projects.filter(p => p.projectStatus === ProjectStatus.Working || p.projectStatus === ProjectStatus.Rejected);
  const needingCorrections = openProjects.filter(p => p.projectStatus === ProjectStatus.Rejected).length;
  // With one open project it is the default; otherwise the student chooses.
  const defaultProject = openProjects.length === 1 ? String(openProjects[0].parentProject.id) : openProjects.length === 0 ? GENERAL : '';

  const [form, setForm] = useState(() => emptyForm(defaultProject));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The week's entries give both today's list and the totals. The period is fixed when the
  // page opens, so the query does not change on every render.
  const week = useMemo(() => {
    const now = new Date();
    return { from: startOfWeek(now), to: addDays(startOfWeek(now), 7), today: startOfDay(now) };
  }, []);
  const { data: entryData } = useQuery<{ worktimeEntries: { entries: Entry[] | null } | null }>(GET_WORKTIME_ENTRIES, {
    variables: { studentId, from: week.from.toISOString(), to: week.to.toISOString() },
    skip: !studentId,
    fetchPolicy: 'cache-and-network',
  });
  const { data: reminderData } = useQuery<{ worktimeReminders: { projects: Reminder[] | null; internships?: InternshipReminder[] | null } | null }>(GET_WORKTIME_REMINDERS, {
    variables: { studentId },
    skip: !studentId,
    fetchPolicy: 'cache-and-network',
  });

  const refetchQueries = [GET_WORKTIME_ENTRIES, GET_WORKTIME_REMINDERS, GET_STUDENT_PROJECTS, GET_ASSIGNED_PROJECT];
  const [createEntry] = useMutation<{ createWorktimeEntry: Response }>(CREATE_WORKTIME_ENTRY, { refetchQueries, awaitRefetchQueries: true });
  const [deleteEntry] = useMutation<{ deleteWorktimeEntry: Response }>(DELETE_WORKTIME_ENTRY, { refetchQueries });

  const weekEntries = entryData?.worktimeEntries?.entries ?? [];
  // Today's entries in time order (the query gives the newest first).
  const todayEntries = weekEntries.filter(entry => new Date(entry.startDate) >= week.today).reverse();
  const total = (entries: Entry[]) => entries.reduce((sum, entry) => sum + entry.durationMinutes, 0);
  const reminders = reminderData?.worktimeReminders?.projects ?? [];
  const internshipReminders = reminderData?.worktimeReminders?.internships ?? [];
  // Entries of a returned or accepted project cannot be changed; general study time can.
  const statusOf = new Map(projects.map(p => [String(p.parentProject.id), p.projectStatus]));
  const canDelete = (entry: Entry) =>
    !isWorkdayLocked(entry) && (!entry.project || isEditableStatus(statusOf.get(String(entry.project.id))));

  const set = (field: keyof typeof form, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!form.project) return setError('Valitse projekti tai yleinen opiskelu.');
    if (!form.date || !form.start || !form.end) return setError('Anna päivä sekä aloitus- ja lopetusaika.');
    if (form.end <= form.start) return setError('Lopetusajan pitää olla aloitusajan jälkeen.');
    if (!form.description.trim()) return setError('Kirjoita lyhyesti, mitä teit.');

    setSaving(true);
    try {
      const { data } = await createEntry({
        variables: {
          studentId,
          projectId: form.project === GENERAL ? null : form.project,
          entry: {
            startDate: new Date(`${form.date}T${form.start}`).toISOString(),
            endDate: new Date(`${form.date}T${form.end}`).toISOString(),
            description: form.description.trim(),
          },
        },
      });
      const response = data?.createWorktimeEntry;
      if (!response?.success) return setError(response?.message ?? 'Kirjaus epäonnistui.');
      addAlert('Työaika kirjattu.', 'success');
      setForm(emptyForm(form.project));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (entry: Entry) => {
    try {
      const { data } = await deleteEntry({ variables: { id: entry.id } });
      if (!data?.deleteWorktimeEntry?.success) addAlert(data?.deleteWorktimeEntry?.message ?? 'Poisto epäonnistui.', 'error');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5" /> Työaika</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">
          {openProjects.length === 0
            ? 'Sinulla ei ole projekteja työn alla. Voit kirjata yleistä opiskeluaikaa.'
            : `Sinulla on ${openProjects.length} ${openProjects.length === 1 ? 'projekti' : 'projektia'} työn alla.`}
          {needingCorrections > 0 && <span className="font-medium text-amber-800"> {needingCorrections} odottaa korjauksia.</span>}
        </p>

        {(reminders.length > 0 || internshipReminders.length > 0) && (
          <ul role="status" className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            {reminders.map(reminder => (
              <li key={reminder.projectId} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <TriangleAlert className="h-4 w-4 shrink-0" />
                  <span>Projektiin <strong>{reminder.name}</strong> ei ole kirjattu työaikaa {reminder.weekdaysWithoutWorktime} arkipäivään.</span>
                </span>
                <Button size="sm" variant="outline" className="bg-background" onClick={() => set('project', String(reminder.projectId))}>
                  Kirjaa aikaa
                </Button>
              </li>
            ))}
            {internshipReminders.map(reminder => (
              <li key={`internship-${reminder.internshipId}`} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <TriangleAlert className="h-4 w-4 shrink-0" />
                  <span>{internshipReminderText(reminder)}</span>
                </span>
                <Button size="sm" variant="outline" className="bg-background" asChild>
                  <Link to={`/studentdashboard/internships/${reminder.internshipId}`}>Kirjaa työpäivä</Link>
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={submit} className="grid gap-3 md:grid-cols-[minmax(12rem,2fr)_9.5rem_8rem_8rem_minmax(10rem,3fr)_auto] md:items-end">
          <div className="space-y-1">
            <Label htmlFor="worktime-project">Mihin</Label>
            <Select value={form.project} onValueChange={value => set('project', value)}>
              <SelectTrigger id="worktime-project" className="w-full">
                <SelectValue placeholder="Valitse projekti" />
              </SelectTrigger>
              <SelectContent>
                {openProjects.map(project => (
                  <SelectItem key={project.parentProject.id} value={String(project.parentProject.id)}>
                    {project.parentProject.name}
                  </SelectItem>
                ))}
                <SelectItem value={GENERAL}>Yleinen opiskelu</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="worktime-date">Päivä</Label>
            <Input id="worktime-date" type="date" value={form.date} onChange={e => set('date', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="worktime-start">Aloitus</Label>
            <Input id="worktime-start" type="time" value={form.start} onChange={e => set('start', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="worktime-end">Lopetus</Label>
            <Input id="worktime-end" type="time" value={form.end} onChange={e => set('end', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="worktime-description">Mitä teit</Label>
            <Input id="worktime-description" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Esim. tein lomakkeen validoinnin" />
          </div>
          <Button type="submit" disabled={saving}>{saving ? 'Kirjataan...' : 'Kirjaa'}</Button>
        </form>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <h3 className="font-semibold">Tänään</h3>
            <p className="text-muted-foreground">
              Tänään <strong className="text-foreground">{formatMinutes(total(todayEntries))}</strong>
              {' · '}Tällä viikolla <strong className="text-foreground">{formatMinutes(total(weekEntries))}</strong>
            </p>
          </div>
          {todayEntries.length === 0
            ? <p className="text-sm text-muted-foreground">Ei kirjauksia tänään.</p>
            : (
              <ul className="divide-y rounded-md border text-sm">
                {todayEntries.map(entry => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2">
                    <span className="shrink-0 tabular-nums sm:w-24">{time(entry.startDate)}–{time(entry.endDate)}</span>
                    <span className="order-last min-w-0 basis-full sm:order-none sm:basis-auto sm:flex-1">
                      <span className="font-medium">{entryTargetName(entry)}</span>
                      {entry.description && <span className="text-muted-foreground"> · {richTextPreview(entry.description)}</span>}
                    </span>
                    <span className="ml-auto shrink-0 tabular-nums text-muted-foreground sm:ml-0">{formatMinutes(entry.durationMinutes)}</span>
                    {canDelete(entry)
                      ? (
                        <Button variant="ghost" size="icon-sm" aria-label="Poista kirjaus" onClick={() => remove(entry)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )
                      : <span className="w-8" aria-hidden />}
                  </li>
                ))}
              </ul>
            )}
        </div>
      </CardContent>
    </Card>
  );
};

export default WorktimeCard;
