// Adding and removing a student's tutkinnon osat right in the study plan (HOKS), for a
// teacher: units of the student's peruste, mandatory and optional ones.

import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { ASSIGN_QUALIFICATION_UNIT_TO_STUDENT, UNASSIGN_QUALIFICATION_UNIT_FROM_STUDENT } from '@/graphql/GetStudyPlan';
import { refetchStudyPlan, type UnitOption } from './study-plan-units';

interface UpdateResult { success: boolean; message?: string | null }

/** Runs a study plan mutation and shows its result as an alert. */
function useRun() {
  const { addAlert } = useAlerts();
  return async (action: () => Promise<{ data?: unknown }>, done: string) => {
    try {
      const { data } = await action();
      const result = data ? Object.values(data as Record<string, UpdateResult>)[0] : undefined;
      if (!result?.success) addAlert(result?.message ?? 'Tallennus epäonnistui.', 'error');
      else addAlert(done, 'success');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };
}

export function UnitAdder({ studentId, options, assignedIds }: {
  studentId: string;
  /** The units of the student's peruste. */
  options: UnitOption[];
  assignedIds: Set<number>;
}) {
  const run = useRun();
  const [assignUnit, { loading }] = useMutation(ASSIGN_QUALIFICATION_UNIT_TO_STUDENT, refetchStudyPlan);
  const [selected, setSelected] = useState('');
  // Units taken out of use (Tutkinnot) are not offered.
  const available = options.filter(u => !assignedIds.has(u.id) && u.isActive !== false);
  const groups = [
    { label: 'Tutkinnon pakolliset osat', units: available.filter(u => u.isMandatory) },
    { label: 'Valinnaiset ja muut tutkinnon osat', units: available.filter(u => !u.isMandatory) },
  ].filter(group => group.units.length > 0);

  const add = () => {
    const unit = available.find(u => String(u.id) === selected);
    setSelected('');
    if (unit) void run(() => assignUnit({ variables: { studentId, qualificationUnitId: String(unit.id) } }), `${unit.name} lisätty.`);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Select value={selected} onValueChange={setSelected}>
        <SelectTrigger className="w-96 max-w-full" aria-label="Lisättävä tutkinnon osa">
          <SelectValue placeholder={available.length ? 'Lisää tutkinnon osa, myös valinnainen' : 'Kaikki perusteen tutkinnon osat on lisätty'} />
        </SelectTrigger>
        <SelectContent>
          {groups.map(group => (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.units.map(unit => (
                <SelectItem key={unit.id} value={String(unit.id)}>
                  {unit.name}{unit.scope != null ? ` (${unit.scope} osp)` : ''}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <Button disabled={loading || !selected} onClick={add}>
        <Plus className="size-4" />
        Lisää
      </Button>
    </div>
  );
}

export function UnitRemoveButton({ studentId, unit }: { studentId: string; unit: { id: number; name: string } }) {
  const run = useRun();
  const [unassignUnit, { loading }] = useMutation(UNASSIGN_QUALIFICATION_UNIT_FROM_STUDENT, refetchStudyPlan);
  const [open, setOpen] = useState(false);

  const remove = () => {
    setOpen(false);
    void run(() => unassignUnit({ variables: { studentId, qualificationUnitId: String(unit.id) } }), `${unit.name} poistettu.`);
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={loading} onClick={() => setOpen(true)}>
        <Trash2 className="size-4" />
        Poista tutkinnon osa opiskelijalta
      </Button>
      <ConfirmDialog
        open={open}
        title={`Poistetaanko ${unit.name}?`}
        description="Tutkinnon osa poistuu opiskelijan HOKSista. Opiskelijan projektit ja kuitatut osaamiset säilyvät."
        confirmText="Poista"
        onConfirm={remove}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
