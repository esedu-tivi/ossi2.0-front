// The osaamiset of an internship's qualification unit on the teacher's internship page: what
// the student has gained, and how the job supervisor has marked (shown at work) and
// commented on them. A teacher, admin or counselor acknowledges the marked osaamiset not
// yet acknowledged as gained in this internship; the rest is done in the HOKS.
import { useMutation, useQuery } from '@apollo/client';
import { BriefcaseBusiness, CheckCircle2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import RichText from '@/components/common/RichText';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { ePerusteetUrl } from '@/components/Qualifications/qualification-status';
import { INTERNSHIP_COMPETENCES } from '@/graphql/SupervisorCompetences';
import { ACKNOWLEDGE_COMPETENCES, GET_STUDENT_COMPETENCES } from '@/graphql/StudentCompetences';
import { competenceDate as date, gainedText, type InternshipCompetences } from './internship-competences';

type Result = { status?: number; success: boolean; message: string | null } | null | undefined;

export default function TeacherInternshipCompetences({ studentId, internshipId, canAcknowledge }: {
  studentId: string;
  internshipId: string;
  /** A teacher, admin or counselor (not one waiting for approval). */
  canAcknowledge: boolean;
}) {
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const variables = { id: internshipId };
  const { data, loading, error } = useQuery<{ internshipCompetences: (NonNullable<Result> & { competences: InternshipCompetences | null }) | null }>(
    INTERNSHIP_COMPETENCES, { variables, fetchPolicy: 'cache-and-network' });
  const [acknowledge, { loading: acknowledging }] = useMutation<{ acknowledgeCompetences: Result & { acknowledged?: number | null } }>(ACKNOWLEDGE_COMPETENCES, {
    refetchQueries: [{ query: INTERNSHIP_COMPETENCES, variables }, GET_STUDENT_COMPETENCES],
    awaitRefetchQueries: true,
  });

  const response = data?.internshipCompetences;
  if (loading && !response) return <p className="text-sm text-muted-foreground">Ladataan...</p>;
  if (error || !response?.success) return <p role="alert" className="text-sm text-destructive">Osaamisia ei voitu ladata.</p>;
  const competences = response.competences;
  if (!competences) return <p className="text-sm text-muted-foreground">Harjoittelujaksoon ei ole liitetty tutkinnon osaa.</p>;

  const requirements = [...new Map(competences.groups.flatMap(group => group.requirements).map(r => [r.id, r])).values()];
  const gained = requirements.filter(r => r.acknowledgement).length;
  const demonstrated = requirements.filter(r => r.observation?.demonstrated).length;
  const commented = requirements.filter(r => r.observation?.comment).length;
  const toAcknowledge = requirements.filter(r => r.observation?.demonstrated && !r.acknowledgement);

  const acknowledgeMarked = async () => {
    const count = toAcknowledge.length;
    const confirmed = await confirm({
      title: 'Kuittaa ohjaajan merkitsemät osaamiset',
      description: `${count} ${count === 1 ? 'osaaminen kuitataan' : 'osaamista kuitataan'} hankituksi tässä harjoittelujaksossa (tapa: työpaikka).`,
      confirmText: 'Kuittaa',
    });
    if (!confirmed) return;
    try {
      const result = (await acknowledge({
        variables: { studentId, competenceIds: toAcknowledge.map(r => r.id), method: 'WORKPLACE', internshipId },
      })).data?.acknowledgeCompetences;
      if (!result?.success) return addAlert(result?.message ?? 'Kuittaus epäonnistui.', 'error');
      addAlert(`${result.acknowledged ?? count} ${(result.acknowledged ?? count) === 1 ? 'osaaminen' : 'osaamista'} kuitattu.`, 'success');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : 'Kuittaus epäonnistui.', 'error');
    }
  };

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <strong>{competences.unit.name}</strong>
          {competences.unit.peruste && (
            <>
              {' · '}
              <a href={ePerusteetUrl(competences.unit.peruste.id)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">
                ePerusteet
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">(avautuu uuteen välilehteen)</span>
              </a>
            </>
          )}
        </p>
        {canAcknowledge && toAcknowledge.length > 0 && (
          <Button size="sm" onClick={acknowledgeMarked} disabled={acknowledging}>
            <CheckCircle2 /> Kuittaa ohjaajan merkitsemät ({toAcknowledge.length})
          </Button>
        )}
      </div>
      <p className="text-muted-foreground">
        Osaamisia <strong className="text-foreground">{requirements.length}</strong>
        {' · '}Hankittu <strong className="text-foreground">{gained}</strong>
        {' · '}Ohjaaja merkinnyt osoitetuksi <strong className="text-foreground">{demonstrated}</strong>
        {' · '}Kommentoitu <strong className="text-foreground">{commented}</strong>
      </p>
      {competences.unitCompletion && (
        <p className="flex items-center gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-green-950">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
          Koko tutkinnon osa on kuitattu {date(competences.unitCompletion.acknowledgedAt)}.
        </p>
      )}

      {requirements.length === 0 && <p className="text-muted-foreground">Tutkinnon osalla ei ole ammattitaitovaatimuksia.</p>}
      {competences.groups.map(group => (
        <section key={group.id} className="space-y-1">
          {group.title && <h3 className="font-medium">{group.title}</h3>}
          <ul className="space-y-2" aria-label={group.title ?? 'Osaamiset'}>
            {group.requirements.map(requirement => {
              const observation = requirement.observation;
              return (
                <li key={requirement.id} className="flex items-start gap-2">
                  {requirement.acknowledgement
                    ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-label="Hankittu" />
                    : <span className="mt-1.5 ml-1.5 mr-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <p>{requirement.description}</p>
                    {requirement.acknowledgement && <p className="text-xs text-green-800">{gainedText(requirement.acknowledgement)}</p>}
                    {observation && (
                      <div className="mt-1 rounded-md bg-sky-50 p-2 text-xs text-sky-950">
                        <p className="flex items-center gap-1.5 font-medium">
                          <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {observation.demonstrated ? 'Ohjaaja merkinnyt osoitetuksi työpaikalla' : 'Ohjaajan kommentti'}
                          <span className="font-normal text-sky-900">
                            {observation.author && ` · ${observation.author.firstName} ${observation.author.lastName}`} · {date(observation.updatedAt)}
                          </span>
                        </p>
                        {observation.comment && <RichText text={observation.comment} className="mt-1" />}
                      </div>
                    )}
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
