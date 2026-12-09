// The osaamiset (ammattitaitovaatimukset) of the internship's qualification unit for the job
// supervisor: the unit's ePerusteet, which osaamiset the student has already gained, and the
// supervisor's own observations. The supervisor marks an osaaminen shown at work and can
// comment on it; a teacher then acknowledges the osaaminen.
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { CheckCircle2, ExternalLink, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import RichText from '@/components/common/RichText';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { ePerusteetUrl } from '@/components/Qualifications/qualification-status';
import { SET_COMPETENCE_OBSERVATION, SUPERVISOR_INTERNSHIP_COMPETENCES } from '@/graphql/SupervisorCompetences';
import CommentForm from '@/components/InternshipDiary/CommentForm';

type Method = 'PROJECT' | 'RECOGNITION' | 'WORKPLACE';

interface Observation {
  competenceRequirementId: string;
  demonstrated: boolean;
  comment: string | null;
  author: { id: string; firstName: string; lastName: string } | null;
  updatedAt: string;
}

interface Requirement {
  id: string;
  description: string | null;
  acknowledgement: { method: Method; acknowledgedAt: string; thisInternship: boolean } | null;
  observation: Observation | null;
}

interface Competences {
  unit: { id: string; name: string | null; peruste: { id: string; name: string | null } | null };
  unitCompletion: { method: Method; acknowledgedAt: string } | null;
  groups: { id: string; title: string | null; requirements: Requirement[] }[];
}

type Result = { status: number; success: boolean; message: string | null } | null | undefined;

const date = (value: string) => new Date(value).toLocaleDateString('fi-FI');

/** How the student gained the osaaminen, without the grounds. */
const gainedText = (acknowledgement: NonNullable<Requirement['acknowledgement']>) => {
  const how = acknowledgement.thisInternship ? 'tässä harjoittelujaksossa'
    : acknowledgement.method === 'PROJECT' ? 'projektissa'
      : acknowledgement.method === 'WORKPLACE' ? 'työpaikalla'
        : 'tunnistettu aiemmasta osaamisesta';
  return `Hankittu ${how} ${date(acknowledgement.acknowledgedAt)}`;
};

export default function SupervisorCompetences({ internshipId, succeeded }: {
  internshipId: string;
  /** Whether the request succeeded; an ended session goes to the login. */
  succeeded: (result: Result) => boolean;
}) {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const variables = { id: internshipId };
  const { data, loading, error } = useQuery<{ supervisorInternshipCompetences: (NonNullable<Result> & { competences: Competences | null }) | null }>(
    SUPERVISOR_INTERNSHIP_COMPETENCES, { variables, fetchPolicy: 'cache-and-network' });
  const [save] = useMutation<{ setCompetenceObservation: Result }>(SET_COMPETENCE_OBSERVATION, {
    refetchQueries: [{ query: SUPERVISOR_INTERNSHIP_COMPETENCES, variables }],
    awaitRefetchQueries: true,
  });
  const [commenting, setCommenting] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const response = data?.supervisorInternshipCompetences;
  useEffect(() => {
    if (response?.status === 401) succeeded(response);
  }, [response, succeeded]);

  if (loading && !response) return <p className="text-muted-foreground">Ladataan…</p>;
  if (error || !response?.success) return <p role="alert">Osaamisia ei voitu ladata.</p>;
  const competences = response.competences;
  if (!competences) return <p className="text-sm text-muted-foreground">Harjoittelujaksoon ei ole liitetty tutkinnon osaa.</p>;

  const requirements = competences.groups.flatMap(group => group.requirements);
  const total = new Set(requirements.map(r => r.id)).size;
  const gained = new Set(requirements.filter(r => r.acknowledgement).map(r => r.id)).size;
  const demonstrated = new Set(requirements.filter(r => r.observation?.demonstrated).map(r => r.id)).size;

  /** Saves the observation; false when it failed. */
  const setObservation = async (requirement: Requirement, demonstratedNow: boolean, comment: string | null) => {
    setSaving(requirement.id);
    setSaveError(null);
    try {
      const result = (await save({ variables: { internshipId, competenceId: requirement.id, demonstrated: demonstratedNow, comment } })).data?.setCompetenceObservation;
      if (!succeeded(result)) setSaveError(result?.message ?? 'Merkinnän tallennus epäonnistui.');
      return !!result?.success;
    } catch {
      setSaveError('Merkinnän tallennus epäonnistui.');
      return false;
    } finally {
      setSaving(null);
    }
  };

  const removeComment = async (requirement: Requirement) => {
    const confirmed = await confirm({ title: 'Poista kommentti', description: 'Poistetaanko kommenttisi osaamisesta?', confirmText: 'Poista' });
    if (confirmed) await setObservation(requirement, requirement.observation?.demonstrated ?? false, null);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2 text-sm">
        <h2 className="text-lg font-semibold">{competences.unit.name}</h2>
        {competences.unit.peruste && (
          <a
            href={ePerusteetUrl(competences.unit.peruste.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-4"
          >
            Tutkinnon perusteet ePerusteissa{competences.unit.peruste.name && `: ${competences.unit.peruste.name}`}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">(avautuu uuteen välilehteen)</span>
          </a>
        )}
        <p className="text-muted-foreground">
          Merkitse osaamiset, jotka opiskelija on osoittanut työpaikalla, ja kommentoi niitä halutessasi.
          Opettaja arvioi ja kuittaa osaamiset merkintöjesi perusteella.
        </p>
        <p className="text-muted-foreground">
          Osaamisia <strong className="text-foreground">{total}</strong>
          {' · '}Hankittu <strong className="text-foreground">{gained}</strong>
          {' · '}Merkitty osoitetuksi <strong className="text-foreground">{demonstrated}</strong>
        </p>
        {competences.unitCompletion && (
          <p className="flex items-center gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-green-950">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
            Opiskelija on suorittanut koko tutkinnon osan {date(competences.unitCompletion.acknowledgedAt)}.
          </p>
        )}
        {saveError && <p role="alert" className="text-destructive">{saveError}</p>}
      </div>

      {total === 0 && <p className="text-sm text-muted-foreground">Tutkinnon osalla ei ole ammattitaitovaatimuksia.</p>}
      {competences.groups.map(group => (
        <section key={group.id} className="space-y-2">
          {group.title && <h3 className="font-medium">{group.title}</h3>}
          <ul className="space-y-2" aria-label={group.title ?? 'Osaamiset'}>
            {group.requirements.map(requirement => {
              const checkboxId = `demonstrated-${group.id}-${requirement.id}`;
              const observation = requirement.observation;
              return (
                <li key={requirement.id} className="rounded-lg border bg-card p-3 text-sm">
                  <div className="flex items-start gap-2">
                    {requirement.acknowledgement
                      ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-label="Hankittu" />
                      : <span className="mt-1.5 ml-1.5 mr-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />}
                    <div className="min-w-0 flex-1 space-y-2">
                      <p>{requirement.description}</p>
                      {requirement.acknowledgement && (
                        <p className="text-xs text-green-800">{gainedText(requirement.acknowledgement)}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label htmlFor={checkboxId} className="flex items-center gap-2">
                          <Checkbox
                            id={checkboxId}
                            checked={observation?.demonstrated ?? false}
                            disabled={saving === requirement.id}
                            onCheckedChange={checked => setObservation(requirement, checked === true, observation?.comment ?? null)}
                          />
                          Osoitettu työpaikalla
                        </label>
                        {!observation?.comment && commenting !== requirement.id && (
                          <Button variant="ghost" size="sm" onClick={() => setCommenting(requirement.id)}>
                            <MessageSquarePlus />
                            Kommentoi
                          </Button>
                        )}
                      </div>
                      {commenting === requirement.id ? (
                        <CommentForm
                          initial={observation?.comment ?? ''}
                          saveLabel="Tallenna kommentti"
                          onCancel={() => setCommenting(null)}
                          onSave={async content => {
                            const ok = await setObservation(requirement, observation?.demonstrated ?? false, content);
                            if (ok) setCommenting(null);
                            return ok;
                          }}
                        />
                      ) : observation?.comment && (
                        <div className="rounded-md bg-muted p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-muted-foreground">
                              {observation.author ? `${observation.author.firstName} ${observation.author.lastName}` : 'Poistettu käyttäjä'} · {date(observation.updatedAt)}
                            </p>
                            <span className="flex">
                              <Button variant="ghost" size="icon-sm" aria-label="Muokkaa kommenttia" onClick={() => setCommenting(requirement.id)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon-sm" aria-label="Poista kommentti" onClick={() => removeComment(requirement)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </span>
                          </div>
                          <RichText text={observation.comment} className="mt-1" />
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <ConfirmDialog />
    </div>
  );
}
