// The worktime entries of a project in the project dialog (issue #36). While the project is
// at work or returned for corrections, entries can be added, changed and deleted; after it
// is returned, the entries are part of what the teacher reviews and stay as they are.

import React, { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { isEditableStatus } from '@/lib/project-status';
import { dateInputValue, formatMinutes, timeInputValue } from '@/lib/worktime';
import { StudentProject } from '../../../types';
import { CREATE_WORKTIME_ENTRY } from '../../../graphql/CreateWorktimeEntry';
import { DELETE_WORKTIME_ENTRY } from '../../../graphql/DeleteWorktimeEntry';
import { UPDATE_WORKTIME_ENTRY } from '../../../graphql/UpdateWorktimeEntry';
import { GET_STUDENT_PROJECTS } from '../../../graphql/GetStudentProjects';
import { GET_ASSIGNED_PROJECT } from '../../../graphql/GetAssignedProject';
import { GET_WORKTIME_ENTRIES, GET_WORKTIME_REMINDERS } from '../../../graphql/Worktime';

interface TimeTrackingTableProps {
  project: StudentProject | null;
  studentId: number;
}

interface Form {
  date: string;
  start: string;
  end: string;
  description: string;
}

type Response = { success: boolean; message: string | null } | null | undefined;

const REFETCH = [GET_ASSIGNED_PROJECT, GET_STUDENT_PROJECTS, GET_WORKTIME_ENTRIES, GET_WORKTIME_REMINDERS];

const minutes = (start: Date, end: Date) => Math.round((end.getTime() - start.getTime()) / 60_000);

const newForm = (): Form => ({ date: dateInputValue(new Date()), start: '', end: timeInputValue(new Date()), description: '' });

/** The entry of a form, or the reason it is not complete. */
function toEntry(form: Form): { entry?: { startDate: string; endDate: string; description: string }; error?: string } {
  if (!form.date || !form.start || !form.end) return { error: 'Anna päivä sekä aloitus- ja lopetusaika.' };
  if (form.end <= form.start) return { error: 'Lopetusajan pitää olla aloitusajan jälkeen.' };
  if (!form.description.trim()) return { error: 'Kirjoita lyhyesti, mitä teit.' };
  return {
    entry: {
      startDate: new Date(`${form.date}T${form.start}`).toISOString(),
      endDate: new Date(`${form.date}T${form.end}`).toISOString(),
      description: form.description.trim(),
    },
  };
}

const FormCells = ({ form, onChange, label }: { form: Form; onChange: (form: Form) => void; label: string }) => (
  <>
    <TableCell>
      <Input type="date" aria-label={`${label}: päivä`} value={form.date} onChange={e => onChange({ ...form, date: e.target.value })} className="h-8 w-36" />
    </TableCell>
    <TableCell>
      <Input type="time" aria-label={`${label}: aloitus`} value={form.start} onChange={e => onChange({ ...form, start: e.target.value })} className="h-8 w-28" />
    </TableCell>
    <TableCell>
      <Input type="time" aria-label={`${label}: lopetus`} value={form.end} onChange={e => onChange({ ...form, end: e.target.value })} className="h-8 w-28" />
    </TableCell>
    <TableCell className="text-muted-foreground">-</TableCell>
    <TableCell>
      <Input aria-label={`${label}: kuvaus`} value={form.description} onChange={e => onChange({ ...form, description: e.target.value })} className="h-8" />
    </TableCell>
  </>
);

const TimeTrackingTable: React.FC<TimeTrackingTableProps> = ({ project, studentId }) => {
  const [form, setForm] = useState<Form>(newForm);
  const [editing, setEditing] = useState<{ id: number; form: Form } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [createEntry] = useMutation<{ createWorktimeEntry: Response }>(CREATE_WORKTIME_ENTRY, { refetchQueries: REFETCH, awaitRefetchQueries: true });
  const [updateEntry] = useMutation<{ updateWorktimeEntry: Response }>(UPDATE_WORKTIME_ENTRY, { refetchQueries: REFETCH, awaitRefetchQueries: true });
  const [deleteEntry] = useMutation<{ deleteWorktimeEntry: Response }>(DELETE_WORKTIME_ENTRY, { refetchQueries: REFETCH, awaitRefetchQueries: true });

  const editable = isEditableStatus(project?.projectStatus);
  const entries = [...(project?.worktimeEntries ?? [])]
    .map(entry => ({ ...entry, start: new Date(entry.startDate), end: new Date(entry.endDate) }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const total = entries.reduce((sum, entry) => sum + minutes(entry.start, entry.end), 0);

  /** Runs a mutation; returns true when it succeeded, otherwise shows why. */
  const run = async (action: () => Promise<Response>) => {
    setError(null);
    setBusy(true);
    try {
      const response = await action();
      if (!response?.success) {
        setError(response?.message ?? 'Tallennus epäonnistui.');
        return false;
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!project) return;
    const { entry, error: invalid } = toEntry(form);
    if (!entry) return setError(invalid ?? null);
    const ok = await run(async () => (await createEntry({ variables: { studentId, projectId: project.parentProject.id, entry } })).data?.createWorktimeEntry);
    if (ok) setForm(newForm());
  };

  const save = async () => {
    if (!editing) return;
    const { entry, error: invalid } = toEntry(editing.form);
    if (!entry) return setError(invalid ?? null);
    const ok = await run(async () => (await updateEntry({ variables: { id: editing.id, entry } })).data?.updateWorktimeEntry);
    if (ok) setEditing(null);
  };

  const remove = (id: number) => run(async () => (await deleteEntry({ variables: { id } })).data?.deleteWorktimeEntry);

  const startEditing = (entry: (typeof entries)[number]) => {
    setError(null);
    setEditing({
      id: entry.id,
      form: { date: dateInputValue(entry.start), start: timeInputValue(entry.start), end: timeInputValue(entry.end), description: entry.description ?? '' },
    });
  };

  return (
    <div className="space-y-2">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pvm</TableHead>
              <TableHead>Aloitus klo</TableHead>
              <TableHead>Lopetus klo</TableHead>
              <TableHead>Kesto</TableHead>
              <TableHead>Kuvaus</TableHead>
              {editable && <TableHead className="w-20"><span className="sr-only">Toiminnot</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {editable && (
              <TableRow>
                <FormCells form={form} onChange={setForm} label="Uusi kirjaus" />
                <TableCell>
                  <Button variant="ghost" size="icon-sm" onClick={add} disabled={busy} aria-label="Lisää kirjaus" title="Lisää kirjaus">
                    <Plus className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            )}
            {entries.map(entry => (editing?.id === entry.id
              ? (
                <TableRow key={entry.id} className="bg-muted/40">
                  <FormCells form={editing.form} onChange={next => setEditing({ id: entry.id, form: next })} label="Muokattava kirjaus" />
                  <TableCell className="whitespace-nowrap">
                    <Button variant="ghost" size="icon-sm" onClick={save} disabled={busy} aria-label="Tallenna muutos" title="Tallenna">
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(null); setError(null); }} aria-label="Peru muokkaus" title="Peru">
                      <X className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              )
              : (
                <TableRow key={entry.id}>
                  <TableCell>{entry.start.toLocaleDateString('fi-FI')}</TableCell>
                  <TableCell>{entry.start.toLocaleTimeString('fi-FI', { timeStyle: 'short' })}</TableCell>
                  <TableCell>{entry.end.toLocaleTimeString('fi-FI', { timeStyle: 'short' })}</TableCell>
                  <TableCell className="tabular-nums">{formatMinutes(minutes(entry.start, entry.end))}</TableCell>
                  <TableCell className="whitespace-normal">{entry.description}</TableCell>
                  {editable && (
                    <TableCell className="whitespace-nowrap">
                      <Button variant="ghost" size="icon-sm" onClick={() => startEditing(entry)} disabled={busy} aria-label="Muokkaa kirjausta" title="Muokkaa">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => remove(entry.id)} disabled={busy} aria-label="Poista kirjaus" title="Poista">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              )))}
          </TableBody>
          {entries.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">Yhteensä</TableCell>
                <TableCell className="font-semibold tabular-nums">{formatMinutes(total)}</TableCell>
                <TableCell colSpan={editable ? 2 : 1} />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
};

export default TimeTrackingTable;
