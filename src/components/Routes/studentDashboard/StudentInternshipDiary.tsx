// The student's internship diary (työpäiväkirja): a workday is the start and end time and
// what the student did, written with the editor. The job supervisor sees the workdays and
// can comment on them; the comments are shown here.
import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlateEditor from '@/components/common/plate-editor';
import DiaryWorkdays, { DiarySummary } from '@/components/InternshipDiary/DiaryWorkdays';
import { isWorkdayLocked, type DiaryWorkday } from '@/components/InternshipDiary/diary-types';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { hasRichTextContent } from '@/lib/rich-text';
import { dateInputValue, timeInputValue } from '@/lib/worktime';
import { GET_MY_INTERNSHIPS } from '@/graphql/GetMyInternships';
import { MY_STUDENT_ID } from '@/graphql/InternshipDiary';
import { GET_WORKTIME_ENTRIES } from '@/graphql/Worktime';
import { CREATE_WORKTIME_ENTRY } from '@/graphql/CreateWorktimeEntry';
import { UPDATE_WORKTIME_ENTRY } from '@/graphql/UpdateWorktimeEntry';
import { DELETE_WORKTIME_ENTRY } from '@/graphql/DeleteWorktimeEntry';

interface MyInternship {
  id: string;
  startDate: string | null;
  endDate: string | null;
  info: string | null;
  workplace: { name: string; jobSupervisor: { firstName: string; lastName: string } | null } | null;
  qualificationUnit: { name: string } | null;
}

type Response = { success: boolean; message: string | null } | null | undefined;

const shortDate = (value: string | null) => (value ? new Date(value).toLocaleDateString('fi-FI') : '');

/** Which days the student can write workdays for: the days of the internship. */
function workdayRangeHint(internship: { startDate: string | null; endDate: string | null }) {
  const { startDate, endDate } = internship;
  if (startDate && endDate) return `Voit kirjata työpäiviä harjoittelujakson ajalta ${shortDate(startDate)}–${shortDate(endDate)}.`;
  if (startDate) return `Voit kirjata työpäiviä harjoittelujakson alusta ${shortDate(startDate)} alkaen.`;
  if (endDate) return `Voit kirjata työpäiviä harjoittelujakson loppuun ${shortDate(endDate)} asti.`;
  return null;
}

/** Today, or the nearest day of the internship. */
function defaultDay(internship: MyInternship | undefined) {
  const today = dateInputValue(new Date());
  if (!internship) return today;
  const first = internship.startDate ? dateInputValue(new Date(internship.startDate)) : null;
  const last = internship.endDate ? dateInputValue(new Date(internship.endDate)) : null;
  if (first && today < first) return first;
  if (last && today > last) return last;
  return today;
}

// Without the internship yet the day is empty, and the form shows the internship's default day.
const emptyForm = (internship?: MyInternship) => ({ date: internship ? defaultDay(internship) : '', start: '', end: '', description: '' });

export default function StudentInternshipDiary() {
  const { id } = useParams();
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();

  const { data: internshipData, loading: internshipLoading } = useQuery(GET_MY_INTERNSHIPS);
  const { data: meData } = useQuery(MY_STUDENT_ID);
  const studentId: string | undefined = meData?.me?.user?.id;
  const internship: MyInternship | undefined = (internshipData?.myInternships?.internships ?? [])
    .find((row: MyInternship) => String(row.id) === id);

  const variables = { studentId, internshipId: id };
  const { data: entryData, loading: entriesLoading } = useQuery<{ worktimeEntries: { entries: DiaryWorkday[] | null } | null }>(
    GET_WORKTIME_ENTRIES, { variables, skip: !studentId || !id, fetchPolicy: 'cache-and-network' });
  const workdays = useMemo(() => entryData?.worktimeEntries?.entries ?? [], [entryData]);

  const refetchQueries = [{ query: GET_WORKTIME_ENTRIES, variables }];
  const [createEntry] = useMutation<{ createWorktimeEntry: Response }>(CREATE_WORKTIME_ENTRY, { refetchQueries, awaitRefetchQueries: true });
  const [updateEntry] = useMutation<{ updateWorktimeEntry: Response }>(UPDATE_WORKTIME_ENTRY, { refetchQueries, awaitRefetchQueries: true });
  const [deleteEntry] = useMutation<{ deleteWorktimeEntry: Response }>(DELETE_WORKTIME_ENTRY, { refetchQueries });

  const [form, setForm] = useState(() => emptyForm());
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (field: keyof typeof form, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const resetForm = () => {
    setForm(emptyForm(internship));
    setEditing(null);
    setError(null);
    setFormKey(key => key + 1); // a new editor: the editor does not clear with an empty value
  };

  const startEdit = (workday: DiaryWorkday) => {
    setForm({
      date: dateInputValue(new Date(workday.startDate)),
      start: timeInputValue(new Date(workday.startDate)),
      end: timeInputValue(new Date(workday.endDate)),
      description: workday.description ?? '',
    });
    setEditing(workday.id);
    setError(null);
    setFormKey(key => key + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const date = form.date || defaultDay(internship);
    if (!date || !form.start || !form.end) return setError('Anna päivä sekä aloitus- ja lopetusaika.');
    if (form.end <= form.start) return setError('Lopetusajan pitää olla aloitusajan jälkeen.');
    if (!hasRichTextContent(form.description)) return setError('Kirjoita, mitä teit työpäivän aikana.');

    const entry = {
      startDate: new Date(`${date}T${form.start}`).toISOString(),
      endDate: new Date(`${date}T${form.end}`).toISOString(),
      description: form.description,
    };
    setSaving(true);
    try {
      const response = editing
        ? (await updateEntry({ variables: { id: editing, entry } })).data?.updateWorktimeEntry
        : (await createEntry({ variables: { studentId, internshipId: id, entry } })).data?.createWorktimeEntry;
      if (!response?.success) return setError(response?.message ?? 'Tallennus epäonnistui.');
      addAlert(editing ? 'Työpäivä päivitetty.' : 'Työpäivä kirjattu.', 'success');
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (workday: DiaryWorkday) => {
    const hasComments = (workday.comments?.length ?? 0) > 0;
    const confirmed = await confirm({
      title: 'Poista työpäivä',
      description: `Poistetaanko työpäivä ${shortDate(workday.startDate)}?${hasComments ? ' Myös ohjaajan kommentit poistuvat.' : ''}`,
      confirmText: 'Poista',
    });
    if (!confirmed) return;
    try {
      const { data } = await deleteEntry({ variables: { id: workday.id } });
      if (!data?.deleteWorktimeEntry?.success) return addAlert(data?.deleteWorktimeEntry?.message ?? 'Poisto epäonnistui.', 'error');
      if (editing === workday.id) resetForm();
      addAlert('Työpäivä poistettu.', 'success');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  if (internshipLoading) return <p className="p-4 text-muted-foreground">Ladataan...</p>;
  if (!internship) {
    return (
      <div className="space-y-3 p-2">
        <p>Harjoittelujaksoa ei löytynyt.</p>
        <Button variant="outline" asChild><Link to="/studentdashboard/internships"><ArrowLeft /> Harjoittelujaksot</Link></Button>
      </div>
    );
  }

  const supervisor = internship.workplace?.jobSupervisor;
  const minDate = internship.startDate ? dateInputValue(new Date(internship.startDate)) : undefined;
  const maxDate = internship.endDate ? dateInputValue(new Date(internship.endDate)) : undefined;
  const rangeHint = workdayRangeHint(internship);

  return (
    <div className="space-y-4 p-2">
      <Button variant="outline" asChild><Link to="/studentdashboard/internships"><ArrowLeft /> Harjoittelujaksot</Link></Button>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Työpäiväkirja: {internship.workplace?.name ?? 'Harjoittelu'}</h1>
        <p className="text-sm text-muted-foreground">
          {[`${shortDate(internship.startDate)}–${shortDate(internship.endDate)}`, internship.qualificationUnit?.name,
            supervisor && `Ohjaaja ${supervisor.firstName} ${supervisor.lastName}`].filter(Boolean).join(' · ')}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{editing ? 'Muokkaa työpäivää' : 'Uusi työpäivä'}</CardTitle>
          <CardDescription>Työpaikkaohjaajasi näkee työpäivät ja voi kommentoida niitä.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="diary-date">Päivä</Label>
                <Input id="diary-date" type="date" min={minDate} max={maxDate} value={form.date || defaultDay(internship)} onChange={e => set('date', e.target.value)}
                  aria-describedby={rangeHint ? 'diary-date-hint' : undefined} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="diary-start">Aloitus</Label>
                <Input id="diary-start" type="time" value={form.start} onChange={e => set('start', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="diary-end">Lopetus</Label>
                <Input id="diary-end" type="time" value={form.end} onChange={e => set('end', e.target.value)} />
              </div>
            </div>
            {rangeHint && <p id="diary-date-hint" className="text-sm text-muted-foreground">{rangeHint}</p>}
            <PlateEditor key={formKey} label="Mitä teit työpäivän aikana" height={160} value={form.description} onChange={value => set('description', value)} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || !studentId}>{saving ? 'Tallennetaan...' : editing ? 'Tallenna muutokset' : 'Kirjaa työpäivä'}</Button>
              {editing && <Button type="button" variant="outline" onClick={resetForm}>Peruuta</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Työpäivät</h2>
        <DiarySummary workdays={workdays} />
      </div>
      {entriesLoading && workdays.length === 0
        ? <p className="text-sm text-muted-foreground">Ladataan...</p>
        : (
          <DiaryWorkdays
            workdays={workdays}
            emptyText="Et ole vielä kirjannut työpäiviä."
            workdayActions={workday => !isWorkdayLocked(workday) && (
              <>
                <Button variant="ghost" size="icon-sm" aria-label="Muokkaa työpäivää" onClick={() => startEdit(workday)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Poista työpäivä" onClick={() => remove(workday)}><Trash2 className="h-4 w-4" /></Button>
              </>
            )}
          />
        )}
      <ConfirmDialog />
    </div>
  );
}
