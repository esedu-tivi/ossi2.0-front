// A teacher's view of a student's worktime (issue #48): all entries, both for projects and
// general study time, with filters and a summary, and the student's reminder setting.
// The teacher can only look at the entries, not change them.

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Search, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAlerts } from '@/context/use-alerts';
import { addDays, dateInputValue, entryTargetKey, entryTargetName, formatMinutes, internshipReminderText, startOfDay, startOfMonth, startOfWeek, worktimeSummary, type InternshipReminder } from '@/lib/worktime';
import { richTextPreview } from '@/lib/rich-text';
import { GET_WORKTIME_ENTRIES, GET_WORKTIME_REMINDERS, SET_WORKTIME_REMINDER_DAYS } from '@/graphql/Worktime';

type Period = 'week' | 'month' | 'all' | 'custom';

interface Entry {
  id: string;
  startDate: string;
  endDate: string;
  description: string | null;
  durationMinutes: number;
  project: { id: string; name: string | null } | null;
  /** A workday of an internship; the description is the diary text (HTML). */
  internship?: { id: string; workplaceName: string | null } | null;
}

interface Reminder {
  projectId: string;
  name: string | null;
  weekdaysWithoutWorktime: number;
}

const ALL = 'all';
const GENERAL = 'general';

const date = (value: string) => new Date(value).toLocaleDateString('fi-FI');
const time = (value: string) => new Date(value).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });

/** The query period; the end is exclusive. */
function periodRange(period: Period, from: string, to: string) {
  const now = new Date();
  if (period === 'week') return { from: startOfWeek(now), to: addDays(startOfWeek(now), 7) };
  if (period === 'month') return { from: startOfMonth(now), to: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
  if (period === 'custom') {
    return {
      from: from ? startOfDay(new Date(`${from}T00:00`)) : undefined,
      to: to ? addDays(startOfDay(new Date(`${to}T00:00`)), 1) : undefined,
    };
  }
  return { from: undefined, to: undefined };
}

const ReminderSetting = ({ studentId }: { studentId: string }) => {
  const { addAlert } = useAlerts();
  const { data } = useQuery<{ worktimeReminders: { reminderDays: number | null; projects: Reminder[] | null; internships?: InternshipReminder[] | null } | null }>(
    GET_WORKTIME_REMINDERS, { variables: { studentId }, fetchPolicy: 'cache-and-network' });
  const [save, { loading: saving }] = useMutation<{ setWorktimeReminderDays: { success: boolean; message: string | null } | null }>(
    SET_WORKTIME_REMINDER_DAYS, { refetchQueries: [GET_WORKTIME_REMINDERS] });
  const current = data?.worktimeReminders?.reminderDays ?? 0;
  const [days, setDays] = useState('');
  useEffect(() => setDays(current > 0 ? String(current) : ''), [current]);

  const reminders = data?.worktimeReminders?.projects ?? [];
  const internshipReminders = data?.worktimeReminders?.internships ?? [];

  const submit = async (value: number | null) => {
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 30)) {
      return addAlert('Anna arkipäivien määrä väliltä 1–30.', 'error');
    }
    const { data: result } = await save({ variables: { studentId, days: value } });
    if (!result?.setWorktimeReminderDays?.success) {
      return addAlert(result?.setWorktimeReminderDays?.message ?? 'Asetusta ei tallennettu.', 'error');
    }
    addAlert(value ? `Muistutus ${value} arkipäivän jälkeen.` : 'Muistutus poistettu käytöstä.', 'success');
  };

  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={e => { e.preventDefault(); void submit(days === '' ? null : Number(days)); }}
      >
        <Label htmlFor="reminder-days" className="font-normal">Muistuta kirjaamattomasta työajasta, kun on kulunut</Label>
        <Input id="reminder-days" type="number" min={1} max={30} value={days} onChange={e => setDays(e.target.value)} className="w-20" />
        <span className="text-sm">arkipäivää</span>
        <Button type="submit" variant="outline" disabled={saving}>Tallenna</Button>
        {current > 0 && <Button type="button" variant="ghost" disabled={saving} onClick={() => submit(null)}>Ei muistutusta</Button>}
        <p className="basis-full text-sm text-muted-foreground">
          {current > 0 ? `Opiskelija saa muistutuksen, kun avoimeen projektiin ei ole kirjattu työaikaa ${current} arkipäivään.` : 'Muistutus ei ole käytössä tällä opiskelijalla.'}
        </p>
      </form>
      {(reminders.length > 0 || internshipReminders.length > 0) && (
        <ul role="status" className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          {reminders.map(reminder => (
            <li key={reminder.projectId} className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              <span>Projektiin <strong>{reminder.name}</strong> ei ole kirjattu työaikaa {reminder.weekdaysWithoutWorktime} arkipäivään.</span>
            </li>
          ))}
          {internshipReminders.map(reminder => (
            <li key={`internship-${reminder.internshipId}`} className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              <span>{internshipReminderText(reminder)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const StudentWorktime = ({ studentId }: { studentId: string }) => {
  const [period, setPeriod] = useState<Period>('month');
  const [from, setFrom] = useState(dateInputValue(startOfMonth(new Date())));
  const [to, setTo] = useState(dateInputValue(new Date()));
  const [project, setProject] = useState(ALL);
  const [search, setSearch] = useState('');

  const range = useMemo(() => periodRange(period, from, to), [period, from, to]);
  const { data, loading, error } = useQuery<{ worktimeEntries: { success: boolean; message: string | null; entries: Entry[] | null } | null }>(
    GET_WORKTIME_ENTRIES,
    {
      variables: { studentId, from: range.from?.toISOString(), to: range.to?.toISOString() },
      fetchPolicy: 'cache-and-network',
    },
  );

  const periodEntries = useMemo(() => data?.worktimeEntries?.entries ?? [], [data]);
  // The choices are the projects and internships with entries in the period.
  const projects = worktimeSummary(periodEntries).filter(row => row.key !== GENERAL);
  const words = search.toLocaleLowerCase('fi').split(/\s+/).filter(Boolean);
  const entries = periodEntries.filter(entry =>
    (project === ALL || entryTargetKey(entry) === project)
    && words.every(word => richTextPreview(entry.description).toLocaleLowerCase('fi').includes(word)));
  const summary = worktimeSummary(entries);
  const total = summary.reduce((sum, row) => sum + row.minutes, 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="py-3"><CardTitle>Muistutus</CardTitle></CardHeader>
        <CardContent><ReminderSetting studentId={studentId} /></CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3"><CardTitle>Työaikakirjaukset</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="worktime-period">Aikaväli</Label>
              <Select value={period} onValueChange={value => setPeriod(value as Period)}>
                <SelectTrigger id="worktime-period" className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">Tämä viikko</SelectItem>
                  <SelectItem value="month">Tämä kuukausi</SelectItem>
                  <SelectItem value="all">Kaikki</SelectItem>
                  <SelectItem value="custom">Valitse päivät</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {period === 'custom' && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="worktime-from">Alkaen</Label>
                  <Input id="worktime-from" type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-40" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="worktime-to">Päättyen</Label>
                  <Input id="worktime-to" type="date" value={to} onChange={e => setTo(e.target.value)} className="w-40" />
                </div>
              </>
            )}
            <div className="space-y-1">
              <Label htmlFor="worktime-filter-project">Projekti</Label>
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="worktime-filter-project" className="w-60"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Kaikki</SelectItem>
                  <SelectItem value={GENERAL}>Yleinen opiskelu</SelectItem>
                  {projects.map(row => <SelectItem key={row.key} value={row.key}>{row.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="worktime-search">Hae kuvauksesta</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="worktime-search" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
          {data?.worktimeEntries && !data.worktimeEntries.success && (
            <p className="text-sm text-destructive">{data.worktimeEntries.message ?? 'Haku epäonnistui.'}</p>
          )}

          <section aria-label="Yhteenveto" className="rounded-md border p-3">
            <p className="font-semibold">Yhteensä {formatMinutes(total)} · {entries.length} {entries.length === 1 ? 'kirjaus' : 'kirjausta'}</p>
            {summary.length > 1 && (
              <ul className="mt-2 space-y-1 text-sm">
                {summary.map(row => (
                  <li key={row.key} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate">{row.name}</span>
                    <span className="h-2 w-32 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${total ? (100 * row.minutes) / total : 0}%` }} />
                    </span>
                    <span className="w-24 text-right tabular-nums">{formatMinutes(row.minutes)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {loading && !data && <p className="text-sm text-muted-foreground">Haetaan kirjauksia...</p>}
          {!loading && entries.length === 0 && <p className="text-sm text-muted-foreground">Ei kirjauksia valituilla ehdoilla.</p>}
          {entries.length > 0 && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Päivä</TableHead>
                    <TableHead>Aika</TableHead>
                    <TableHead className="text-right">Kesto</TableHead>
                    <TableHead>Projekti</TableHead>
                    <TableHead>Kuvaus</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell className="tabular-nums">{date(entry.startDate)}</TableCell>
                      <TableCell className="tabular-nums">{time(entry.startDate)}–{time(entry.endDate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMinutes(entry.durationMinutes)}</TableCell>
                      <TableCell>{entry.project || entry.internship ? entryTargetName(entry) : <span className="text-muted-foreground">Yleinen opiskelu</span>}</TableCell>
                      <TableCell className="whitespace-normal">{richTextPreview(entry.description)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentWorktime;
