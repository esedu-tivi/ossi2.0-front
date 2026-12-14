// The teacher's "Vaihda" button beside the suoritustapa in a student's study plan (HOKS): the
// whole qualification or only some of its units. The dialog shows what changes: the student's
// units stay; to the whole qualification its mandatory units are added, and a partial one has no
// tutkintonimike, so its mandatory units can then be removed one by one.

import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { SET_STUDENT_QUALIFICATION_COMPLETION } from '@/graphql/GetStudyPlan';
import { refetchStudyPlan } from './study-plan-units';
import type { EditableStudent } from './TitleChange';

type Completion = 'FULL_COMPLETION' | 'PARTIAL_COMPLETION';

interface UpdateResult { success: boolean; message?: string | null }

/** Nothing before the student has a peruste and a suoritustapa. */
const CompletionChange = ({ student }: { student: EditableStudent }) => {
  const current = student.qualificationCompletion;
  if (!student.studyingQualification || (current !== 'FULL_COMPLETION' && current !== 'PARTIAL_COMPLETION')) return null;
  return <CompletionDialog student={student} current={current} />;
};

function CompletionDialog({ student, current }: { student: EditableStudent; current: Completion }) {
  const target: Completion = current === 'FULL_COMPLETION' ? 'PARTIAL_COMPLETION' : 'FULL_COMPLETION';
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setCompletion, { loading }] = useMutation(SET_STUDENT_QUALIFICATION_COMPLETION, refetchStudyPlan);

  const assigned = new Set((student.assignedQualificationUnits ?? []).map(u => u.id));
  const added = (student.studyingQualification?.units ?? []).filter(u => u.isMandatory && !assigned.has(u.id));
  const title = student.studyingQualificationTitle?.name;

  const openChange = (next: boolean) => {
    setOpen(next);
    if (next) setError(null);
  };

  const save = async () => {
    setError(null);
    try {
      const { data } = await setCompletion({ variables: { studentId: student.id, qualificationCompletion: target } });
      const result = data ? Object.values(data as Record<string, UpdateResult>)[0] : undefined;
      if (result?.success) setOpen(false);
      else setError(result?.message ?? 'Tallennus epäonnistui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const toPartial = target === 'PARTIAL_COMPLETION';
  return (
    <Dialog open={open} onOpenChange={openChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-auto py-1.5" aria-label="Vaihda suoritustapa">
          <Pencil /> Vaihda
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{toPartial ? 'Muuta tutkinnon osien suorittajaksi' : 'Muuta koko tutkinnon suorittajaksi'}</DialogTitle>
          <DialogDescription>
            {toPartial
              ? 'Opiskelija suorittaa jatkossa vain osan tutkinnosta (osatutkinto).'
              : 'Opiskelija suorittaa jatkossa koko tutkinnon.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
          <p className="font-medium">HOKS muuttuu seuraavasti:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>Opiskelijan nykyiset tutkinnon osat, projektit ja tunnustetut osaamiset säilyvät.</li>
            {toPartial ? (
              <>
                {title && <li>Tutkintonimike ({title}) poistetaan, koska osatutkinnolla ei ole tutkintonimikettä.</li>}
                <li>Pakollisetkin tutkinnon osat voi tämän jälkeen poistaa opintosuunnitelmasta.</li>
              </>
            ) : (
              <>
                <li>
                  {added.length === 0
                    ? 'Tutkinnon pakolliset osat ovat jo opiskelijalla.'
                    : `Lisätään tutkinnon pakolliset osat: ${added.map(u => u.name).join(', ')}.`}
                </li>
                <li>Tutkintonimike valitaan tämän jälkeen erikseen.</li>
              </>
            )}
          </ul>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Peruuta</Button>
          <Button onClick={save} disabled={loading}>{loading ? 'Tallennetaan...' : 'Vaihda suoritustapa'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default CompletionChange;
