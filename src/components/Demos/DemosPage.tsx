// "Näytöt" (/demos): the students doing a qualification unit's näyttö, when each started and its
// deadline. A teacher moves the deadline; the vastuuohjaaja is told a week before it.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { CalendarClock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAlerts } from '@/context/use-alerts';
import { GET_DEMOS, SET_DEMO_DEADLINE } from '@/graphql/Demos';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { cn } from '@/lib/utils';
import { daysUntil, deadlineText, fiDay, fiTime, STATUS_LABEL, todayDay, type Demo } from './demos';

type Response = { success: boolean; message: string | null; demo?: Demo | null };

function DeadlineDialog({ demo, onClose }: { demo: Demo; onClose: () => void }) {
  const { addAlert } = useAlerts();
  const [value, setValue] = useState(demo.deadline ?? '');
  const [error, setError] = useState<string | null>(null);
  const [save, { loading }] = useMutation<{ setDemoDeadline: Response }>(SET_DEMO_DEADLINE, { refetchQueries: ['Demos'], awaitRefetchQueries: true });
  const name = `${demo.firstName ?? ''} ${demo.lastName ?? ''}`.trim();

  const submit = async (deadline: string | null) => {
    setError(null);
    try {
      const result = (await save({ variables: { studentId: demo.studentId, projectId: demo.projectId, deadline } })).data?.setDemoDeadline;
      if (!result?.success) return setError(result?.message ?? 'Tallennus epäonnistui.');
      addAlert(deadline ? `Näytön deadline on nyt ${fiDay(deadline)} (${name}).` : `Näytön deadline poistettu (${name}).`, 'success');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !loading) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Siirrä deadlinea</DialogTitle>
          <DialogDescription>{name}: {demo.projectName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="demo-deadline">Deadline</Label>
          <Input id="demo-deadline" type="date" value={value} onChange={e => setValue(e.target.value)} />
          <p className="text-xs text-muted-foreground">Vastuuohjaaja saa ilmoituksen viikkoa ennen uutta deadlinea.</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2">
          {demo.deadline && <Button variant="ghost" className="sm:mr-auto" disabled={loading} onClick={() => submit(null)}>Poista deadline</Button>}
          <Button variant="outline" onClick={onClose} disabled={loading}>Peruuta</Button>
          <Button onClick={() => submit(value)} disabled={loading || !value || value === demo.deadline}>{loading ? 'Tallennetaan...' : 'Tallenna'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function DemosPage() {
  const { canReview, userId } = useTeacherRole();
  const [done, setDone] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [editing, setEditing] = useState<Demo | null>(null);
  const { data, loading, error } = useQuery<{ demos: { success: boolean; message: string | null; demos: Demo[] | null } }>(
    GET_DEMOS, { variables: { done }, fetchPolicy: 'cache-and-network' });
  const demos = data?.demos?.demos ?? [];
  const shown = onlyMine ? demos.filter(d => d.advisor && d.advisor.id === userId) : demos;
  const today = todayDay();
  const late = shown.filter(d => d.deadline && ['WORKING', 'REJECTED'].includes(d.status) && daysUntil(d.deadline, today) < 0).length;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Näytöt</h1>
        <p className="text-sm text-muted-foreground">
          Opiskelijat, jotka tekevät tutkinnon osan näyttöä. Näyttö avautuu, kun tutkinnon osan muut projektit on hyväksytty,
          ja sen deadline lasketaan aloituksesta näytön keston mukaan koulupäivinä. Vastuuohjaaja saa ilmoituksen viikkoa ennen deadlinea.
        </p>
      </div>

      <Card className="gap-3 py-4">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 px-4">
          <CardTitle className="text-base">
            {shown.length} {shown.length === 1 ? 'näyttö' : 'näyttöä'}
            {late > 0 && <span className="ml-2 font-normal text-destructive">· {late} myöhässä</span>}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Label className="flex items-center gap-2 font-normal">
              <Switch checked={onlyMine} onCheckedChange={setOnlyMine} aria-label="Vain omat ohjattavat" /> Vain omat ohjattavat
            </Label>
            <Label className="flex items-center gap-2 font-normal">
              <Switch checked={done} onCheckedChange={setDone} aria-label="Myös hyväksytyt" /> Myös hyväksytyt (90 pv)
            </Label>
          </div>
        </CardHeader>
        <CardContent className="px-4">
          {error && <p className="text-sm text-destructive">Haku epäonnistui: {error.message}</p>}
          {data && !data.demos.success && <p className="text-sm text-destructive">{data.demos.message}</p>}
          {loading && !data && <p className="text-sm text-muted-foreground">Haetaan näyttöjä...</p>}
          {data && data.demos.success && shown.length === 0 && (
            <p className="text-sm text-muted-foreground">{onlyMine ? 'Ohjattavillasi ei ole näyttöjä kesken.' : 'Kukaan ei tee näyttöä juuri nyt.'}</p>
          )}
          {shown.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Opiskelija</th>
                    <th className="py-2 pr-3 font-medium">Näyttö</th>
                    <th className="py-2 pr-3 font-medium">Aloitettu</th>
                    <th className="py-2 pr-3 font-medium">Deadline</th>
                    <th className="py-2 pr-3 font-medium">Tila</th>
                    <th className="py-2 pr-3 font-medium">Vastuuohjaaja</th>
                    {canReview && <th className="py-2 font-medium"><span className="sr-only">Toiminnot</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {shown.map(d => {
                    const open = d.status === 'WORKING' || d.status === 'REJECTED';
                    const days = d.deadline ? daysUntil(d.deadline, today) : null;
                    return (
                      <tr key={`${d.studentId}-${d.projectId}`} className="border-b last:border-0 align-top">
                        <td className="py-2 pr-3">
                          <Link to={`/teacherdashboard/students/${d.studentId}`} className="font-medium text-primary underline-offset-4 hover:underline">
                            {d.firstName} {d.lastName}
                          </Link>
                          {d.groupName && <span className="block text-xs text-muted-foreground">{d.groupName}</span>}
                        </td>
                        <td className="py-2 pr-3">
                          <Link to={`/teacherprojects/${d.projectId}`} className="underline-offset-4 hover:underline">{d.projectName}</Link>
                          {d.units.length > 0 && <span className="block text-xs text-muted-foreground">{d.units.map(u => u.name).join(', ')}</span>}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">{d.startDate ? fiTime(d.startDate) : '–'}</td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          {d.deadline ? fiDay(d.deadline) : <span className="text-muted-foreground">Ei asetettu</span>}
                          {open && days !== null && (
                            <span className={cn('block text-xs', days < 0 ? 'font-medium text-destructive' : days <= 7 ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                              {deadlineText(days)}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge variant={d.status === 'ACCEPTED' ? 'secondary' : d.status === 'REJECTED' ? 'destructive' : 'outline'}>{STATUS_LABEL[d.status] ?? d.status}</Badge>
                        </td>
                        <td className="py-2 pr-3">{d.advisor ? `${d.advisor.firstName} ${d.advisor.lastName}` : <span className="text-muted-foreground">Ei asetettu</span>}</td>
                        {canReview && (
                          <td className="py-2 text-right">
                            {d.status !== 'ACCEPTED' && (
                              <Button size="sm" variant="outline" onClick={() => setEditing(d)} aria-label={`Siirrä deadlinea: ${d.firstName} ${d.lastName}`}>
                                <CalendarClock className="size-4" /> Siirrä
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      {editing && <DeadlineDialog demo={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
