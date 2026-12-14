// A project's students at work: one row per student, or per team in a group work, with the start,
// when it should be ready (the teacher's deadline or the estimate) and the state.
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import type { ScheduleBreak } from '@/lib/study-schedule';
import { cn } from '@/lib/utils';
import { daysText, fullName, STATUS_LABEL, workRows, workTiming, type Work } from './project-work';

const fiDate = (date: Date | string) => new Date(date).toLocaleDateString('fi-FI');

export default function ProjectWorkTable({ works, now = new Date(), holidays = [] }: { works: Work[]; now?: Date; holidays?: ScheduleBreak[] }) {
  const rows = workRows(works);
  const teams = rows.some(row => row.team);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b">
            <th className="py-2 pr-3 font-medium">{teams ? 'Ryhmätyön tekijät' : 'Opiskelija'}</th>
            <th className="py-2 pr-3 font-medium">Ryhmä</th>
            <th className="py-2 pr-3 font-medium">Aloitettu</th>
            <th className="py-2 pr-3 font-medium">Valmis viimeistään</th>
            <th className="py-2 font-medium">Tila</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const first = row.works[0];
            const timing = workTiming(first, now, holidays);
            const shown = new Set(row.works.map(w => w.studentId));
            const members = row.team ? row.team.members : [first];
            const groups = [...new Set(row.works.map(w => w.groupName).filter(Boolean))];
            return (
              <tr key={row.key} className="border-b last:border-0 align-top">
                <td className="py-2 pr-3">
                  <ul className={cn(row.team && 'space-y-0.5')}>
                    {members.map(member => (
                      <li key={member.studentId}>
                        <Link to={`/teacherdashboard/students/${member.studentId}`}
                          className={cn('underline-offset-4 hover:underline', shown.has(member.studentId) ? 'font-medium text-primary' : 'text-muted-foreground')}>
                          {fullName(member)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="py-2 pr-3 text-muted-foreground">{groups.join(', ') || '–'}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{first.startDate ? fiDate(first.startDate) : '–'}</td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {timing.target ? (
                    <>
                      {fiDate(timing.target)} <span className="text-xs text-muted-foreground">{timing.isDeadline ? 'deadline' : 'arvio'}</span>
                      {timing.daysLeft !== null && (first.status === 'WORKING' || first.status === 'REJECTED') && (
                        <span className={cn('block text-xs', timing.state === 'late' ? 'font-medium text-destructive' : timing.state === 'soon' ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                          {daysText(timing.daysLeft)}
                        </span>
                      )}
                    </>
                  ) : <span className="text-muted-foreground">Ei kestoa</span>}
                </td>
                <td className="py-2">
                  <Badge variant={first.status === 'REJECTED' ? 'destructive' : first.status === 'RETURNED' ? 'secondary' : 'outline'}>{STATUS_LABEL[first.status] ?? first.status}</Badge>
                  {timing.state === 'late' && <Badge variant="destructive" className="ml-1">Myöhässä</Badge>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
