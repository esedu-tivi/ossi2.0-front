// The osaamiset of an internship's qualification unit, as the job supervisor and the teacher
// see them: what the student has gained (only how and when) and the job supervisor's
// observation (shown at work, comment). See SupervisorCompetences and
// TeacherInternshipCompetences.

export type Method = 'PROJECT' | 'RECOGNITION' | 'WORKPLACE';

export interface CompetenceObservationOfInternship {
  competenceRequirementId: string;
  demonstrated: boolean;
  comment: string | null;
  author: { id: string; firstName: string; lastName: string } | null;
  updatedAt: string;
}

export interface CompetenceRequirement {
  id: string;
  description: string | null;
  acknowledgement: { method: Method; acknowledgedAt: string; thisInternship: boolean } | null;
  observation: CompetenceObservationOfInternship | null;
}

export interface InternshipCompetences {
  unit: { id: string; name: string | null; peruste: { id: string; name: string | null } | null };
  unitCompletion: { method: Method; acknowledgedAt: string } | null;
  groups: { id: string; title: string | null; requirements: CompetenceRequirement[] }[];
}

export const competenceDate = (value: string) => new Date(value).toLocaleDateString('fi-FI');

/** How the student gained the osaaminen, without the grounds. */
export const gainedText = (acknowledgement: NonNullable<CompetenceRequirement['acknowledgement']>) => {
  const how = acknowledgement.thisInternship ? 'tässä harjoittelujaksossa'
    : acknowledgement.method === 'PROJECT' ? 'projektissa'
      : acknowledgement.method === 'WORKPLACE' ? 'työpaikalla'
        : 'tunnistettu aiemmasta osaamisesta';
  return `Hankittu ${how} ${competenceDate(acknowledgement.acknowledgedAt)}`;
};
