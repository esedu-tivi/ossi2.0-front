// The activity log (#87): who did what and when, newest first, with filters by action and
// time, and pages. A student's log (on the student's page for teachers, on Omat opinnot for
// the student) has a summary of the student's activity; the admin's whole log can be
// filtered by a user. What the viewer may see is checked by the service.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Combobox, { type Option } from '@/components/common/combobox';
import { GET_ACTIVITY_LOG } from '@/graphql/ActivityLog';
import {
  ACTION_FILTERS, STUDENT_ACTIVITY, actionLabel, dayBoundary, describeDetails, personName, targetLink,
  type ActivityEntry,
} from '@/lib/activity-log';

const PAGE_SIZE = 50;
const ALL = 'all';

type LogData = {
  activityLog: {
    success: boolean; message: string | null; total: number | null; page: number | null; pageSize: number | null;
    entries: ActivityEntry[] | null;
  } | null;
};

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

interface ActivityLogProps {
  /** Only this student's log; without it, the whole log (admin). */
  studentId?: string;
  /** Who views it, for the links to projects and themes. */
  viewer: 'student' | 'teacher';
  /** The admin's whole log: users to filter by. */
  users?: Option[];
  /** The page has its own heading. */
  hideTitle?: boolean;
}

/** The latest entry of the student's own activity, and how many there were in a week. */
function Summary({ studentId }: { studentId: string }) {
  // Fixed when the view opens: a new time on every render would fetch again and again.
  const [weekAgo] = useState(() => new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
  const login = useQuery<LogData>(GET_ACTIVITY_LOG, { variables: { studentId, action: 'LOGIN,FIRST_LOGIN', pageSize: 1 }, fetchPolicy: 'cache-and-network' });
  const latest = useQuery<LogData>(GET_ACTIVITY_LOG, { variables: { studentId, action: STUDENT_ACTIVITY, pageSize: 1 }, fetchPolicy: 'cache-and-network' });
  const week = useQuery<LogData>(GET_ACTIVITY_LOG, { variables: { studentId, action: STUDENT_ACTIVITY, from: weekAgo, pageSize: 1 }, fetchPolicy: 'cache-and-network' });

  const lastLogin = login.data?.activityLog?.entries?.[0];
  const last = latest.data?.activityLog?.entries?.[0];
  const items = [
    { label: 'Viimeisin kirjautuminen', value: lastLogin ? formatTime(lastLogin.createdAt) : 'Ei kirjautumisia' },
    { label: 'Viimeisin aktiivisuus', value: last ? `${formatTime(last.createdAt)} · ${actionLabel(last.action).toLowerCase()}` : 'Ei aktiivisuutta' },
    { label: 'Toimintoja 7 päivässä', value: String(week.data?.activityLog?.total ?? 0) },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {items.map(item => (
        <div key={item.label} className="rounded-md border p-3">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Target({ entry, viewer }: { entry: ActivityEntry; viewer: 'student' | 'teacher' }) {
  const target = entry.project ? { kind: 'project' as const, ...entry.project } : entry.part ? { kind: 'part' as const, ...entry.part } : null;
  if (!target) return null;
  // A removed project or theme has no name or page.
  if (!target.name) return <span className="text-muted-foreground">{target.kind === 'project' ? 'Poistettu projekti' : 'Poistettu teema'}</span>;
  return <Link to={targetLink(target.kind, target.id, viewer)} className="font-medium underline-offset-4 hover:underline">{target.name}</Link>;
}

const ActivityLog = ({ studentId, viewer, users, hideTitle = false }: ActivityLogProps) => {
  const [action, setAction] = useState(ALL);
  const [fromDay, setFromDay] = useState('');
  const [toDay, setToDay] = useState('');
  const [user, setUser] = useState<Option | null>(null);
  const [page, setPage] = useState(1);
  const wholeLog = studentId === undefined;
  const subjectId = studentId ?? (user ? String(user.id) : undefined);

  const { data, loading, error } = useQuery<LogData>(GET_ACTIVITY_LOG, {
    variables: {
      studentId: subjectId, action: action === ALL ? undefined : action,
      from: dayBoundary(fromDay), to: dayBoundary(toDay, true), page, pageSize: PAGE_SIZE,
    },
    fetchPolicy: 'cache-and-network',
  });
  const log = data?.activityLog;
  const entries = log?.entries ?? [];
  const pages = Math.max(1, Math.ceil((log?.total ?? 0) / PAGE_SIZE));
  const filtered = action !== ALL || fromDay || toDay || user;

  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  const clear = () => { setAction(ALL); setFromDay(''); setToDay(''); setUser(null); setPage(1); };

  return (
    <Card>
      {!hideTitle && (
        <CardHeader className="py-3">
          <CardTitle>Toimintaloki</CardTitle>
        </CardHeader>
      )}
      <CardContent className={hideTitle ? 'space-y-4 pt-6' : 'space-y-4'}>
        {studentId && <Summary studentId={studentId} />}

        <div className="flex flex-wrap items-end gap-3">
          {wholeLog && users && (
            <div className="w-64">
              <Combobox id="activity-user" label="Käyttäjä" value={user} options={users} placeholder="Kaikki käyttäjät"
                noOptionsText="Ei käyttäjiä." onChange={(_, value) => change(setUser)(value)} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="activity-action">Toiminto</Label>
            <Select value={action} onValueChange={change(setAction)}>
              <SelectTrigger id="activity-action" className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Kaikki toiminnot</SelectItem>
                {ACTION_FILTERS.filter(f => wholeLog || !f.staffOnly).map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="activity-from">Alkaen</Label>
            <Input id="activity-from" type="date" className="w-40" value={fromDay} onChange={e => change(setFromDay)(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="activity-to">Päättyen</Label>
            <Input id="activity-to" type="date" className="w-40" value={toDay} onChange={e => change(setToDay)(e.target.value)} />
          </div>
          {filtered && <Button variant="ghost" size="sm" onClick={clear}><X className="size-4" /> Tyhjennä</Button>}
        </div>

        {error || (log && !log.success)
          ? <p role="alert" className="text-sm text-destructive">Lokin haku epäonnistui: {error?.message ?? log?.message}</p>
          : loading && !data
            ? <p className="text-sm text-muted-foreground">Haetaan lokia...</p>
            : entries.length === 0
              ? <p className="text-sm text-muted-foreground">{filtered ? 'Ei merkintöjä näillä rajauksilla.' : 'Lokissa ei ole vielä merkintöjä.'}</p>
              : (
                <ul className="divide-y rounded-md border">
                  {entries.map(entry => {
                    const details = describeDetails(entry);
                    // Someone else did it, e.g. a teacher accepted the student's project.
                    const byOther = entry.user?.id !== entry.subject?.id;
                    return (
                      <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm">
                        <time dateTime={entry.createdAt} className="w-36 shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">{formatTime(entry.createdAt)}</time>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p>
                            {wholeLog && entry.subject && <span className="font-medium">{personName(entry.subject)}: </span>}
                            {actionLabel(entry.action)}
                            {(entry.project || entry.part) && <> · <Target entry={entry} viewer={viewer} /></>}
                          </p>
                          {(details.length > 0 || byOther) && (
                            <p className="text-xs text-muted-foreground">
                              {[...(byOther ? [`tekijä: ${personName(entry.user)}`] : []), ...details].join(' · ')}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

        {pages > 1 && (
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{log?.total} merkintää · sivu {page}/{pages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft className="size-4" /> Uudemmat</Button>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Vanhemmat <ChevronRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ActivityLog;
