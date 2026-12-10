// A teacher marks projects a student has done before OSSI 2, e.g. in the old OSSI, done, so
// that the student need not return them again. Chosen by unit, theme or project; a project in
// several themes is one choice. Accepted projects are shown chosen and cannot be changed.
import { useMemo, useState } from 'react';
import { useMutation } from '@apollo/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAlerts } from '@/context/use-alerts';
import { MARK_STUDENT_PROJECTS_DONE } from '@/graphql/MarkProjectsDone';
import { ProjectStatus, type StudentProject } from '@/types';
import type { StudentUnit } from '@/components/Routes/studentDashboard/StudentInactiveProjectList';

export const DEFAULT_DONE_NOTE = 'Tehty vanhassa OSSIssa.';

const STATUS_TEXT: Partial<Record<ProjectStatus, string>> = {
  [ProjectStatus.Working]: 'työn alla',
  [ProjectStatus.Returned]: 'palautettu',
  [ProjectStatus.Rejected]: 'korjattavana',
};

interface Result { success: boolean; status: number; message: string | null; marked: number | null; alreadyDone: number | null; acknowledged: number | null }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  studentName: string;
  units: StudentUnit[];
  assignedProjects: StudentProject[];
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function MarkProjectsDoneDialog({ open, onOpenChange, studentId, studentName, units, assignedProjects }: Props) {
  const { addAlert } = useAlerts();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [note, setNote] = useState(DEFAULT_DONE_NOTE);
  const [acknowledge, setAcknowledge] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markDone, { loading }] = useMutation<{ markStudentProjectsDone: Result }>(MARK_STUDENT_PROJECTS_DONE, {
    refetchQueries: ['StudentBoard', 'StudentCompetences'],
  });

  const statusOf = useMemo(() => new Map(assignedProjects.map(p => [String(p.parentProject.id), p.projectStatus])), [assignedProjects]);
  const isAccepted = (id: string) => statusOf.get(id) === ProjectStatus.Accepted;
  // The projects that can be chosen, of a theme or a unit.
  const choosable = (projects: { id: number | string }[]) => projects.map(p => String(p.id)).filter(id => !isAccepted(id));

  const state = (ids: string[]): boolean | 'indeterminate' => {
    if (ids.length === 0) return false;
    const n = ids.filter(id => chosen.has(id)).length;
    return n === 0 ? false : n === ids.length ? true : 'indeterminate';
  };
  const toggle = (ids: string[], on: boolean) => setChosen(current => {
    const next = new Set(current);
    ids.forEach(id => (on ? next.add(id) : next.delete(id)));
    return next;
  });

  const reset = () => { setChosen(new Set()); setNote(DEFAULT_DONE_NOTE); setAcknowledge(true); setError(null); };
  const close = (value: boolean) => { if (!value) reset(); onOpenChange(value); };

  const save = async () => {
    setError(null);
    try {
      const result = (await markDone({ variables: { studentId, projectIds: [...chosen], note: note.trim(), acknowledgeCompetences: acknowledge } })).data?.markStudentProjectsDone;
      if (!result?.success) return setError(result?.message ?? 'Kuittaus epäonnistui.');
      const parts = [`Kuitattu ${count(result.marked ?? 0, 'projekti', 'projektia')} tehdyksi`];
      if ((result.acknowledged ?? 0) > 0) parts.push(`${count(result.acknowledged ?? 0, 'osaaminen', 'osaamista')} kuitattiin`);
      addAlert(`${parts.join(', ')}.`, 'success');
      close(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const unitsWithProjects = units.filter(unit => unit.parts.some(part => part.projects.length > 0));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Kuittaa aiemmin tehtyjä projekteja</DialogTitle>
          <DialogDescription>
            Valitse projektit, jotka {studentName} on jo tehnyt esimerkiksi vanhassa OSSIssa. Ne hyväksytään ilman palautusta ja siirtyvät Valmiit-sarakkeeseen.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {unitsWithProjects.length === 0 && <p className="text-sm text-muted-foreground">Opiskelijan tutkinnon osissa ei ole projekteja.</p>}
          {unitsWithProjects.map(unit => {
            const unitIds = [...new Set(unit.parts.flatMap(part => choosable(part.projects)))];
            const unitBox = `unit-${unit.id}`;
            return (
              <fieldset key={unit.id} className="rounded-md border p-3">
                <legend className="px-1">
                  <span className="flex items-center gap-2">
                    <Checkbox id={unitBox} checked={state(unitIds)} disabled={unitIds.length === 0} onCheckedChange={on => toggle(unitIds, on === true)} />
                    <Label htmlFor={unitBox} className="font-semibold">{unit.name}</Label>
                  </span>
                </legend>
                <div className="space-y-2">
                  {unit.parts.filter(part => part.projects.length > 0).map(part => {
                    const partIds = choosable(part.projects);
                    const partBox = `part-${unit.id}-${part.id}`;
                    return (
                      <div key={part.id} className="space-y-1">
                        <span className="flex items-center gap-2">
                          <Checkbox id={partBox} checked={partIds.length === 0 ? true : state(partIds)} disabled={partIds.length === 0} onCheckedChange={on => toggle(partIds, on === true)} />
                          <Label htmlFor={partBox} className="text-sm font-medium">{part.name}</Label>
                        </span>
                        <ul className="ml-6 space-y-1">
                          {part.projects.map(project => {
                            const id = String(project.id);
                            const accepted = isAccepted(id);
                            const status = statusOf.get(id);
                            const box = `project-${part.id}-${id}`;
                            return (
                              <li key={id} className="flex items-center gap-2">
                                <Checkbox id={box} checked={accepted || chosen.has(id)} disabled={accepted} onCheckedChange={on => toggle([id], on === true)} />
                                <Label htmlFor={box} className="text-sm font-normal">
                                  {project.name}
                                  {accepted && <span className="text-xs text-muted-foreground">(hyväksytty)</span>}
                                  {!accepted && status && STATUS_TEXT[status] && <span className="text-xs text-muted-foreground">({STATUS_TEXT[status]})</span>}
                                </Label>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="space-y-3 border-t pt-3">
          <div className="space-y-1">
            <Label htmlFor="done-note">Kommentti projekteihin</Label>
            <Input id="done-note" value={note} maxLength={500} onChange={e => setNote(e.target.value)} />
          </div>
          <span className="flex items-start gap-2">
            <Checkbox id="done-competences" checked={acknowledge} onCheckedChange={on => setAcknowledge(on === true)} className="mt-0.5" />
            <Label htmlFor="done-competences" className="text-sm font-normal leading-snug">
              Kuittaa samalla projekteihin liitetyt osaamiset. Kun tutkinnon osan kaikki osaamiset on kuitattu, tutkinnon osa siirtyy Valmiit-sarakkeeseen.
            </Label>
          </span>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Peruuta</Button>
          <Button onClick={save} disabled={chosen.size === 0 || loading}>
            {loading ? 'Kuitataan...' : chosen.size === 0 ? 'Kuittaa tehdyiksi' : `Kuittaa ${count(chosen.size, 'projekti', 'projektia')} ${chosen.size === 1 ? 'tehdyksi' : 'tehdyiksi'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
