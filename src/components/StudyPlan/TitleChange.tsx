// The teacher's "Vaihda" button beside the tutkintonimike in a student's study plan (HOKS), for
// a full qualification. The dialog chooses the tutkintonimike (path) and shows what changes:
// its mandatory units from ePerusteet are added and the previous title's are removed. Units are
// added and removed one by one in the study plan itself (UnitEditing.tsx).

import { useMemo, useState } from 'react';
import { useMutation } from '@apollo/client';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SET_STUDENT_QUALIFICATION_TITLE } from '@/graphql/GetStudyPlan';
import type { StudyPlanStudent } from './StudyPlan';
import { refetchStudyPlan, type UnitOption } from './study-plan-units';

interface TitleOption { id: number; name: string; mandatoryUnits: { id: number; name: string }[] }

export interface EditableStudent extends StudyPlanStudent {
  studyingQualification?: (NonNullable<StudyPlanStudent['studyingQualification']> & {
    titles?: TitleOption[];
    units?: UnitOption[];
  }) | null;
}

interface UpdateResult { success: boolean; message?: string | null }

/** Nothing for a partial qualification (no tutkintonimike) or before the student has a peruste. */
const TitleChange = ({ student }: { student: EditableStudent }) => {
  const qualification = student.studyingQualification;
  if (!qualification || student.qualificationCompletion !== 'FULL_COMPLETION') return null;
  return <TitleDialog student={student} titles={qualification.titles ?? []} units={qualification.units} />;
};

function TitleDialog({ student, titles, units }: { student: EditableStudent; titles: TitleOption[]; units?: UnitOption[] }) {
  const currentTitleId = student.studyingQualificationTitle?.id ?? null;
  const current = currentTitleId != null ? String(currentTitleId) : '';
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [setTitle, { loading }] = useMutation(SET_STUDENT_QUALIFICATION_TITLE, refetchStudyPlan);

  const assigned = useMemo(() => new Set((student.assignedQualificationUnits ?? []).map(u => u.id)), [student.assignedQualificationUnits]);
  const selectedTitle = titles.find(t => String(t.id) === selected);
  const currentTitle = titles.find(t => t.id === currentTitleId);
  const changed = Boolean(selected) && selected !== current;

  // Mirrors the backend: add the new title's mandatory units; remove the previous
  // title's mandatory units unless the qualification or the new title needs them.
  const change = useMemo(() => {
    if (!selectedTitle) return { add: [], remove: [] };
    const qualificationMandatory = new Set((units ?? []).filter(u => u.isMandatory).map(u => u.id));
    const newUnits = new Set(selectedTitle.mandatoryUnits.map(u => u.id));
    return {
      add: selectedTitle.mandatoryUnits.filter(u => !assigned.has(u.id)),
      remove: (currentTitle?.mandatoryUnits ?? []).filter(u => assigned.has(u.id) && !newUnits.has(u.id) && !qualificationMandatory.has(u.id)),
    };
  }, [selectedTitle, currentTitle, units, assigned]);

  const openChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setSelected(current);
      setError(null);
    }
  };

  const save = async () => {
    setError(null);
    try {
      const { data } = await setTitle({ variables: { studentId: student.id, qualificationTitleId: selected } });
      const result = data ? Object.values(data as Record<string, UpdateResult>)[0] : undefined;
      if (result?.success) setOpen(false);
      else setError(result?.message ?? 'Tallennus epäonnistui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={openChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-auto py-1.5">
          <Pencil /> {currentTitleId != null ? 'Vaihda' : 'Aseta tutkintonimike'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tutkintonimike</DialogTitle>
          <DialogDescription>
            Tutkintonimike määrää opiskelijan polun. Nimikkeen pakolliset tutkinnon osat tulevat ePerusteista ja lisätään
            opiskelijalle; vaihdettaessa edellisen nimikkeen pakolliset osat poistetaan. Muut tutkinnon osat lisätään
            opintosuunnitelman kohdassa Tutkinnon osat.
          </DialogDescription>
        </DialogHeader>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger className="w-full" aria-label="Tutkintonimike">
            <SelectValue placeholder="Valitse tutkintonimike" />
          </SelectTrigger>
          <SelectContent>
            {titles.map(title => <SelectItem key={title.id} value={String(title.id)}>{title.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {changed && (
          <div className="space-y-3 rounded-md border bg-muted/40 p-3 text-sm">
            <p className="font-medium">
              {currentTitle ? `${currentTitle.name} → ${selectedTitle?.name}` : `Tutkintonimikkeeksi ${selectedTitle?.name}`}: HOKS muuttuu seuraavasti.
            </p>
            <UnitList label="Lisätään" units={change.add} />
            <UnitList label="Poistetaan" units={change.remove} />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Peruuta</Button>
          <Button onClick={save} disabled={!changed || loading}>{loading ? 'Tallennetaan...' : 'Tallenna'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UnitList({ label, units }: { label: string; units: { id: number; name: string }[] }) {
  return (
    <div>
      <p className="font-medium">{label}:</p>
      {units.length === 0 ? (
        <p className="text-muted-foreground">ei tutkinnon osia</p>
      ) : (
        <ul className="ml-5 list-disc">
          {units.map(unit => <li key={unit.id}>{unit.name}</li>)}
        </ul>
      )}
    </div>
  );
}

export default TitleChange;
