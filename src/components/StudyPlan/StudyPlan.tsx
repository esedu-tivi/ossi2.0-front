// Study plan (HOKS) of one student, built from real data: the qualification and
// peruste the student studies on, their tutkinnon osat with ammattitaitovaatimukset,
// and the teachers' teemat and projects with the student's own project statuses.
// Used by the student (StudentStudies) and by the teacher (StudentInfo > HOKS).

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useQuery } from '@apollo/client';
import { Badge } from '@/components/ui/badge';
import { GET_STUDENT_COMPETENCES } from '@/graphql/StudentCompetences';
import type { Acknowledgement, CompetenceObservation, UnitCompletion } from './UnitCompetences';
import { UnitAdder, UnitRemoveButton } from './UnitEditing';
import type { ProjectStatus, UnitOption } from './study-plan-units';
import type { ProjectType } from '@/types';
import UnitDetails from './UnitDetails';
import NextSteps from './NextSteps';
import { nextSteps } from './next-steps';
import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export interface StudyPlanStudent {
  id: string;
  firstName: string;
  lastName: string;
  groupId?: string | null;
  qualificationCompletion?: 'FULL_COMPLETION' | 'PARTIAL_COMPLETION' | null;
  studyingQualification?: {
    id: number;
    name?: string | null;
    diaarinumero?: string | null;
    validFrom?: string | null;
    validUntil?: string | null;
    transitionEndsAt?: string | null;
  } | null;
  studyingQualificationTitle?: {
    id?: number | null;
    name?: string | null;
    mandatoryUnits?: { id: number; name: string }[] | null;
  } | null;
  assignedQualificationUnits?: {
    id: number;
    name: string;
    scope?: number | null;
    competenceRequirementGroups: {
      id: number;
      title: string;
      requirements: { id: number; description: string }[];
    }[];
    parts: {
      id: number;
      name: string;
      projects: { id: number; name: string; type?: ProjectType | null; competenceRequirements?: { id: number; description: string | null }[] | null }[];
    }[];
  }[] | null;
  assignedProjects?: { projectId?: string | null; projectStatus?: ProjectStatus | null }[] | null;
}

const CHIP = 'rounded-md border bg-muted px-2.5 py-1 font-medium';

// ePerusteet dates are midnight Finnish time; show them as Finnish dates.
const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fi-FI', { timeZone: 'Europe/Helsinki' }) : null;

/** The qualification and its peruste on one line, and a transition period below. */
function PerusteInfo({ qualification }: { qualification: NonNullable<StudyPlanStudent['studyingQualification']> }) {
  const validFrom = formatDate(qualification.validFrom);
  const validUntil = formatDate(qualification.validUntil);
  const transitionEnds = formatDate(qualification.transitionEndsAt);
  const expired = qualification.validUntil ? new Date(qualification.validUntil) < new Date() : false;

  return (
    <div className="space-y-0.5 text-sm text-muted-foreground">
      <p>
        {qualification.name && <span className="font-medium text-foreground">{qualification.name}</span>}
        {qualification.name && ' · '}
        Peruste {qualification.diaarinumero ?? qualification.id}
        {validFrom && <>, voimassa {validFrom} alkaen</>}
        {validUntil && <> – {validUntil}</>}
      </p>
      {expired && transitionEnds && (
        <p className="font-semibold">Siirtymäajalla: tutkinto on suoritettava tämän perusteen mukaan viimeistään {transitionEnds}.</p>
      )}
    </div>
  );
}

/**
 * canAcknowledge: a teacher, admin or counselor can acknowledge osaamiset and units (#39).
 * unitOptions: the units of the student's peruste; given, a teacher adds and removes units here.
 * titleAction: beside the tutkintonimike, e.g. the teacher's button for changing it.
 * completionAction: beside the suoritustapa, e.g. the teacher's button for changing it.
 */
const StudyPlan = ({ student, canAcknowledge = false, unitOptions, titleAction, completionAction }: {
  student: StudyPlanStudent;
  canAcknowledge?: boolean;
  unitOptions?: UnitOption[];
  titleAction?: ReactNode;
  completionAction?: ReactNode;
}) => {
  const qualification = student.studyingQualification;
  const title = student.studyingQualificationTitle?.name ? student.studyingQualificationTitle : null;
  const units = student.assignedQualificationUnits ?? [];

  const statusByProject = new Map(
    (student.assignedProjects ?? [])
      .filter(project => project.projectId && project.projectStatus)
      .map(project => [String(project.projectId), project.projectStatus as ProjectStatus]),
  );

  const assignedUnitIds = new Set(units.map(unit => unit.id));
  const titleUnitsNotAssigned = (title?.mandatoryUnits ?? []).filter(unit => !assignedUnitIds.has(unit.id));
  // A full qualification's and its title's mandatory units cannot be removed (the backend refuses).
  const mandatoryIds = new Set(student.qualificationCompletion === 'FULL_COMPLETION'
    ? [...(unitOptions ?? []).filter(u => u.isMandatory).map(u => u.id), ...(title?.mandatoryUnits ?? []).map(u => u.id)]
    : []);
  const totalScope = units.reduce((sum, unit) => sum + (unit.scope ?? 0), 0);
  const acceptedProjects = [...statusByProject.values()].filter(status => status === 'ACCEPTED').length;

  // Acknowledged osaamiset and whole units (#61).
  const { data: competenceData } = useQuery<{ studentCompetences: { competences: Acknowledgement[] | null; unitCompletions: UnitCompletion[] | null; observations?: CompetenceObservation[] | null } | null }>(
    GET_STUDENT_COMPETENCES, { variables: { studentId: String(student.id) }, skip: !student.id, fetchPolicy: 'cache-and-network' });
  const acknowledgements = new Map((competenceData?.studentCompetences?.competences ?? []).map(a => [String(a.competenceRequirementId), a]));
  const completions = new Map((competenceData?.studentCompetences?.unitCompletions ?? []).map(u => [String(u.qualificationUnitId), u]));
  // The job supervisors' observations by osaaminen.
  const observations = new Map<string, CompetenceObservation[]>();
  for (const observation of competenceData?.studentCompetences?.observations ?? []) {
    const id = String(observation.competenceRequirementId);
    observations.set(id, [...(observations.get(id) ?? []), observation]);
  }
  const steps = nextSteps(units, statusByProject, new Set(acknowledgements.keys()), new Set(completions.keys()));

  return (
    <Card className="overflow-hidden pt-0">
      <CardHeader className="gap-1 border-b bg-muted py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <CardTitle className="text-xl">
            {student.firstName} {student.lastName}
            {student.groupId && <span className="font-normal text-muted-foreground"> ({student.groupId})</span>}
          </CardTitle>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Opintosuunnitelma</p>
        </div>
        {qualification
          ? <PerusteInfo qualification={qualification} />
          : <p className="text-sm text-muted-foreground">Tutkintoa ei ole vielä valittu.</p>}
      </CardHeader>

      <CardContent className="space-y-6 pt-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex items-center gap-1">
            <span className={CHIP}>
              {student.qualificationCompletion === 'PARTIAL_COMPLETION'
                ? 'Osatutkinnon suorittaja'
                : student.qualificationCompletion === 'FULL_COMPLETION'
                  ? 'Täyden tutkinnon suorittaja'
                  : 'Suoritustapa valitsematta'}
            </span>
            {completionAction}
          </span>
          <span className="flex items-center gap-1">
            <span className={CHIP}>Tutkintonimike: {title?.name ?? 'ei valittu'}</span>
            {titleAction}
          </span>
          <span className={CHIP}>Tutkinnon osia: {units.length} ({totalScope} osp)</span>
          <span className={CHIP}>Projekteja hyväksytty: {acceptedProjects}/{statusByProject.size}</span>
        </div>

        {units.length > 0 && <NextSteps steps={steps} teacher={canAcknowledge} />}

        <section>
          <h2 className="mb-3 text-lg font-semibold">Tutkinnon osat</h2>
          {unitOptions && (
            <div className="mb-3">
              <UnitAdder studentId={String(student.id)} options={unitOptions} assignedIds={assignedUnitIds} />
            </div>
          )}
          {units.length === 0 ? (
            <p className="text-sm text-muted-foreground">Opiskelijalle ei ole vielä liitetty tutkinnon osia.</p>
          ) : (
            <Accordion type="multiple" className="rounded-lg border px-4">
              {units.map(unit => {
                const projects = unit.parts.flatMap(part => part.projects);
                const accepted = projects.filter(p => statusByProject.get(String(p.id)) === 'ACCEPTED').length;
                const requirementIds = unit.competenceRequirementGroups.flatMap(group => group.requirements.map(r => String(r.id)));
                const acknowledgedCount = requirementIds.filter(id => acknowledgements.has(id)).length;
                const completion = completions.get(String(unit.id));

                return (
                  <AccordionItem key={unit.id} value={String(unit.id)}>
                    <AccordionTrigger>
                      <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-2">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{unit.name}</span>
                          {completion && <Badge className="bg-green-100 text-green-900">Kuitattu</Badge>}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {unit.scope != null && <>{unit.scope} osp · </>}
                          projektit {accepted}/{projects.length}
                          {requirementIds.length > 0 && <> · osaamiset {acknowledgedCount}/{requirementIds.length}</>}
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      <UnitDetails
                        studentId={String(student.id)}
                        unit={unit}
                        statusByProject={statusByProject}
                        acknowledgements={acknowledgements}
                        observations={observations}
                        completion={completion}
                        canAcknowledge={canAcknowledge}
                        footer={unitOptions && (
                          mandatoryIds.has(unit.id)
                            ? <span className="text-sm text-muted-foreground">Pakollinen tutkinnon osa</span>
                            : <UnitRemoveButton studentId={String(student.id)} unit={unit} />
                        )}
                      />
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          )}
        </section>

        {titleUnitsNotAssigned.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">Tutkintonimikkeen pakolliset osat</h2>
            <ul className="space-y-1">
              {titleUnitsNotAssigned.map(unit => (
                <li key={unit.id} className="rounded border bg-muted/40 px-3 py-2 text-sm">{unit.name}</li>
              ))}
            </ul>
          </section>
        )}

      </CardContent>
    </Card>
  );
};

export default StudyPlan;
