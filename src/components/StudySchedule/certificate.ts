// What a new opiskelutodistus says, from the student's units, their acknowledged units and the
// etenemissuunnitelma: the teacher checks and completes it before making the PDF.

import { ORGANIZATION } from '@/config/organization';
import type { CertificateData } from '@/lib/study-schedule-pdf';
import { fiDate, fiMonth, today } from '@/lib/study-schedule';

/** "tieto- ja viestintätekniikan perustutkintoa" from "Tieto- ja viestintätekniikan perustutkinto". */
export function qualificationPartitive(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return 'tutkintoa';
  const lower = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
  return /tutkinto$/.test(lower) ? `${lower}a` : `tutkintoa ${trimmed}`;
}

export const PROGRESS_TEXT = 'Opiskelijan opinnot ovat edenneet henkilökohtaisen osaamisen kehittämissuunnitelman mukaisesti.\n'
  + 'Tutkinnon osien suoritukset kirjautuvat vasta, kun tutkinnon osa on kokonaan suoritettu ja arvioitu.';
export const CLOSING_TEXT = 'Opintoja ja tarvittavia toimia on suunniteltu yhteistyössä vastuuohjaajan ja opinto-ohjaajan kanssa.';

export interface CertificateInput {
  firstName: string;
  lastName: string;
  qualificationName?: string | null;
  studiesStartDate?: string | null;
  /** The plan's last school day. */
  graduation?: string | null;
  units: { id: string | number; name: string; scope?: number | null }[];
  completedUnitIds: Set<string>;
  /** When each unit is planned to be done. */
  unitEnds: Map<string, string>;
  signer?: { name: string; phone?: string | null } | null;
}

export function certificateDefaults(input: CertificateInput): CertificateData {
  const name = `${input.firstName} ${input.lastName}`.trim();
  const dates = [
    input.studiesStartDate ? `Opinnot ovat alkaneet ${fiDate(input.studiesStartDate)}` : '',
    input.graduation ? `arvioitu valmistuminen on ${fiDate(input.graduation)}` : '',
  ].filter(Boolean);
  const datesSentence = dates.length === 0 ? '' : ` ${dates.length === 2 ? `${dates[0]} ja ${dates[1]}` : dates[0].charAt(0).toUpperCase() + dates[0].slice(1)}.`;
  const scope = input.units.reduce((sum, unit) => sum + (unit.scope ?? 0), 0);

  return {
    date: today(),
    studentName: name,
    intro: `${name} opiskelee ${ORGANIZATION.nameInessive} ${qualificationPartitive(input.qualificationName)}.${datesSentence}`,
    progress: PROGRESS_TEXT,
    vocationalHeading: `Ammatilliset tutkinnon osat${scope > 0 ? ` ${scope} osp` : ''}:`,
    units: input.units.map(unit => {
      const id = String(unit.id);
      const end = input.unitEnds.get(id);
      return {
        key: id,
        name: unit.name,
        scope: unit.scope != null ? String(unit.scope) : '',
        status: input.completedUnitIds.has(id) ? 'suoritettu' : end ? fiMonth(end) : '',
      };
    }),
    commonHeading: 'Yhteiset tutkinnon osat 35 osp:',
    common: '',
    commonNote: '',
    closing: CLOSING_TEXT,
    place: ORGANIZATION.defaultPlace,
    signerName: input.signer?.name ?? '',
    signerTitle: 'Vastuuohjaaja',
    signerPhone: input.signer?.phone ?? '',
  };
}
