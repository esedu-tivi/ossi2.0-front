// The osaamiset (ammattitaitovaatimukset) of a student's unit with their acknowledgements
// (issue #39). A teacher, admin or counselor can acknowledge chosen osaamiset or the whole
// unit, e.g. completed at another school; the student sees them.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { CheckCircle2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import {
  ACKNOWLEDGE_COMPETENCES,
  ACKNOWLEDGE_QUALIFICATION_UNIT,
  GET_STUDENT_COMPETENCES,
  REMOVE_COMPETENCE_ACKNOWLEDGEMENT,
  REMOVE_QUALIFICATION_UNIT_ACKNOWLEDGEMENT,
} from '@/graphql/StudentCompetences';
import { internalLink } from '@/lib/internal-links';
import AcknowledgeDialog, { type AcknowledgeValue } from './AcknowledgeDialog';
import type { CompetenceProject } from './UnitDetails';
import { statusLabel } from './study-plan-units';

export type CompetenceMethod = 'PROJECT' | 'RECOGNITION' | 'WORKPLACE';

export interface Acknowledgement {
  competenceRequirementId: string;
  method: CompetenceMethod;
  description: string | null;
  project: { id: string; name: string } | null;
  internship: { id: string; workplaceName: string | null } | null;
  unitCompletionId: string | null;
  acknowledgedBy: { firstName: string; lastName: string } | null;
  acknowledgedAt: string;
}

export interface UnitCompletion {
  id: string;
  qualificationUnitId: string;
  method: CompetenceMethod;
  description: string | null;
  acknowledgedBy: { firstName: string; lastName: string } | null;
  acknowledgedAt: string;
}

interface Unit {
  id: number;
  name: string;
  competenceRequirementGroups: { id: number; title: string | null; requirements: { id: number; description: string | null }[] }[];
}

type Response = { success: boolean; message: string | null } | null | undefined;

const METHOD_LABEL: Record<CompetenceMethod, string> = {
  PROJECT: 'Projekti',
  RECOGNITION: 'Tunnistettu',
  WORKPLACE: 'Työpaikka',
};

const date = (value: string) => new Date(value).toLocaleDateString('fi-FI');
const by = (teacher: { firstName: string; lastName: string } | null) => (teacher ? ` · ${teacher.firstName} ${teacher.lastName}` : '');

const acknowledgementText = (a: Acknowledgement) => {
  const what = a.method === 'PROJECT' && a.project ? `Projekti: ${a.project.name}`
    : a.method === 'WORKPLACE' && a.internship ? `Työpaikka${a.internship.workplaceName ? `: ${a.internship.workplaceName}` : ''}`
      : METHOD_LABEL[a.method];
  return `${what} · ${date(a.acknowledgedAt)}${by(a.acknowledgedBy)}`;
};

/** Where an osaaminen not yet acknowledged is gained: the unit's projects, or none (#65). */
function GainedIn({ projects, teacher }: { projects: CompetenceProject[]; teacher: boolean }) {
  if (projects.length === 0) {
    return (
      <span className={`block text-xs ${teacher ? 'text-amber-800' : 'text-muted-foreground'}`}>
        {teacher ? 'Ei projektia: tunnistettava tai hankittava työpaikalla' : 'Ei projektia: sovi hankkimisesta opettajan kanssa'}
      </span>
    );
  }
  return (
    <span className="block text-xs text-muted-foreground">
      Hankitaan:{' '}
      {projects.map((project, i) => (
        <span key={project.id}>
          {i > 0 && ', '}
          <Link to={internalLink('project', project.id)} className="underline-offset-4 hover:underline">{project.name}</Link>
          {project.status && ` (${statusLabel[project.status].toLowerCase()})`}
        </span>
      ))}
    </span>
  );
}

const UnitCompetences = ({ studentId, unit, acknowledgements, completion, canAcknowledge, projectsByCompetence }: {
  studentId: string;
  unit: Unit;
  acknowledgements: Map<string, Acknowledgement>;
  completion?: UnitCompletion;
  canAcknowledge: boolean;
  /** Osaaminen id → the unit's projects that give it. */
  projectsByCompetence?: Map<string, CompetenceProject[]>;
}) => {
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<'competences' | 'unit' | null>(null);

  const refetchQueries = [GET_STUDENT_COMPETENCES];
  const [acknowledge, { loading: acknowledging }] = useMutation<{ acknowledgeCompetences: Response }>(ACKNOWLEDGE_COMPETENCES, { refetchQueries, awaitRefetchQueries: true });
  const [remove] = useMutation<{ removeCompetenceAcknowledgement: Response }>(REMOVE_COMPETENCE_ACKNOWLEDGEMENT, { refetchQueries });
  const [acknowledgeUnit, { loading: acknowledgingUnit }] = useMutation<{ acknowledgeQualificationUnit: Response & { acknowledged?: number } }>(ACKNOWLEDGE_QUALIFICATION_UNIT, { refetchQueries, awaitRefetchQueries: true });
  const [removeUnit] = useMutation<{ removeQualificationUnitAcknowledgement: Response }>(REMOVE_QUALIFICATION_UNIT_ACKNOWLEDGEMENT, { refetchQueries });

  const run = async (action: () => Promise<Response>, done: string) => {
    try {
      const response = await action();
      if (!response?.success) {
        addAlert(response?.message ?? 'Kuittaus epäonnistui.', 'error');
        return false;
      }
      addAlert(done, 'success');
      return true;
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
      return false;
    }
  };

  const toggle = (id: string, checked: boolean) => setSelected(prev => {
    const next = new Set(prev);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  const confirmDialog = async (value: AcknowledgeValue) => {
    const variables = { studentId, ...value };
    const ok = dialog === 'unit'
      ? await run(async () => (await acknowledgeUnit({ variables: { ...variables, qualificationUnitId: String(unit.id) } })).data?.acknowledgeQualificationUnit,
        `Tutkinnon osa ${unit.name} kuitattu.`)
      : await run(async () => (await acknowledge({ variables: { ...variables, competenceIds: [...selected] } })).data?.acknowledgeCompetences,
        `${selected.size} ${selected.size === 1 ? 'osaaminen' : 'osaamista'} kuitattu.`);
    if (ok) {
      setDialog(null);
      setSelected(new Set());
    }
  };

  const removeOne = async (id: string, text: string | null) => {
    const confirmed = await confirm({ title: 'Poista kuittaus', description: `Osaamisen "${text ?? ''}" kuittaus poistetaan.`, confirmText: 'Poista', cancelText: 'Peruuta' });
    if (confirmed) await run(async () => (await remove({ variables: { studentId, competenceId: id } })).data?.removeCompetenceAcknowledgement, 'Kuittaus poistettu.');
  };

  const undoUnit = async () => {
    const confirmed = await confirm({
      title: 'Peru tutkinnon osan kuittaus',
      description: `Tutkinnon osan ${unit.name} kuittaus perutaan, ja sen mukana kuitatut osaamiset poistetaan. Muulla tavalla kuitatut osaamiset säilyvät.`,
      confirmText: 'Peru kuittaus',
      cancelText: 'Peruuta',
    });
    if (confirmed) await run(async () => (await removeUnit({ variables: { studentId, qualificationUnitId: String(unit.id) } })).data?.removeQualificationUnitAcknowledgement, 'Tutkinnon osan kuittaus peruttu.');
  };

  const total = unit.competenceRequirementGroups.reduce((sum, group) => sum + group.requirements.length, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Ammattitaitovaatimukset</h3>
        {canAcknowledge && !completion && total > 0 && (
          <Button size="sm" variant="outline" onClick={() => setDialog('unit')}>
            <CheckCircle2 className="h-4 w-4" /> Kuittaa koko tutkinnon osa
          </Button>
        )}
      </div>

      {completion && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-950">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            <strong>Koko tutkinnon osa kuitattu</strong> ({METHOD_LABEL[completion.method].toLowerCase()}) · {date(completion.acknowledgedAt)}{by(completion.acknowledgedBy)}
            {completion.description && <span className="block">{completion.description}</span>}
          </span>
          {canAcknowledge && <Button size="sm" variant="ghost" onClick={undoUnit}>Peru kuittaus</Button>}
        </div>
      )}

      {total === 0 && <p className="text-sm text-muted-foreground">Ei ammattitaitovaatimuksia.</p>}
      {unit.competenceRequirementGroups.map(group => (
        <div key={group.id}>
          {group.title && <p className="text-sm font-medium">{group.title}</p>}
          <ul className="mt-1 space-y-1 text-sm">
            {group.requirements.map(requirement => {
              const id = String(requirement.id);
              const acknowledgement = acknowledgements.get(id);
              return (
                <li key={requirement.id} className="flex items-start gap-2">
                  {canAcknowledge && !acknowledgement
                    ? <Checkbox className="mt-0.5" checked={selected.has(id)} onCheckedChange={checked => toggle(id, checked === true)} aria-label={`Valitse: ${requirement.description}`} />
                    : acknowledgement
                      ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-label="Kuitattu" />
                      : <span className="mt-1.5 ml-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />}
                  <span className="min-w-0 flex-1">
                    {requirement.description}
                    {!acknowledgement && projectsByCompetence && (
                      <GainedIn projects={projectsByCompetence.get(id) ?? []} teacher={canAcknowledge} />
                    )}
                    {acknowledgement && (
                      <span className="block text-xs text-muted-foreground">
                        {acknowledgementText(acknowledgement)}
                        {acknowledgement.description && !acknowledgement.unitCompletionId && ` · ${acknowledgement.description}`}
                      </span>
                    )}
                  </span>
                  {canAcknowledge && acknowledgement && !acknowledgement.unitCompletionId && (
                    <Button size="icon-sm" variant="ghost" aria-label={`Poista kuittaus: ${requirement.description}`} title="Poista kuittaus"
                      onClick={() => removeOne(id, requirement.description)}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {canAcknowledge && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2">
          <Badge>{selected.size} valittu</Badge>
          <Button size="sm" onClick={() => setDialog('competences')}>Kuittaa valitut</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Tyhjennä valinta</Button>
        </div>
      )}

      <AcknowledgeDialog
        open={dialog !== null}
        studentId={studentId}
        title={dialog === 'unit' ? 'Kuittaa koko tutkinnon osa' : 'Kuittaa osaamiset'}
        description={dialog === 'unit'
          ? `Tutkinnon osan ${unit.name} kaikki osaamiset kuitataan. Jo kuitatut osaamiset säilyttävät kuittauksensa.`
          : `${selected.size} ${selected.size === 1 ? 'osaaminen' : 'osaamista'} tutkinnon osasta ${unit.name}.`}
        onConfirm={confirmDialog}
        onClose={() => setDialog(null)}
        saving={acknowledging || acknowledgingUnit}
      />
      <ConfirmDialog />
    </div>
  );
};

export default UnitCompetences;
