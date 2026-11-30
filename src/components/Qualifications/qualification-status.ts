// Validity of an ePerusteet peruste, for badges and texts.

export interface QualificationValidity {
  validFrom?: string | null;
  validUntil?: string | null;
  transitionEndsAt?: string | null;
}

export type QualificationStatus = 'upcoming' | 'valid' | 'transition' | 'expired';

// ePerusteet gives the last day as midnight (Finnish time) at its start,
// so a date is in force for that whole day.
const endOfDay = (iso: string) => new Date(iso).getTime() + 24 * 60 * 60 * 1000;

export function qualificationStatus(q: QualificationValidity, now: Date = new Date()): QualificationStatus {
  const t = now.getTime();
  if (q.validFrom && new Date(q.validFrom).getTime() > t) return 'upcoming';
  if (!q.validUntil || endOfDay(q.validUntil) > t) return 'valid';
  if (q.transitionEndsAt && endOfDay(q.transitionEndsAt) > t) return 'transition';
  return 'expired';
}

export const STATUS_LABEL: Record<QualificationStatus, string> = {
  upcoming: 'Tulossa voimaan',
  valid: 'Voimassa',
  transition: 'Siirtymäajalla',
  expired: 'Päättynyt',
};

export const STATUS_BADGE_CLASS: Record<QualificationStatus, string> = {
  valid: 'bg-primary text-primary-foreground',
  upcoming: 'bg-blue-100 text-blue-900',
  transition: 'bg-amber-100 text-amber-900',
  expired: 'bg-muted text-muted-foreground',
};

export const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fi-FI', { timeZone: 'Europe/Helsinki' }) : null;

/** "1.8.2022–31.7.2026, siirtymäaika 31.7.2030 asti" */
export function validityText(q: QualificationValidity) {
  const from = formatDate(q.validFrom);
  const until = formatDate(q.validUntil);
  const transition = formatDate(q.transitionEndsAt);
  const range = from && until ? `${from}–${until}` : from ? `${from} alkaen` : until ? `${until} asti` : 'ei voimassaoloaikaa';
  return transition ? `${range}, siirtymäaika ${transition} asti` : range;
}

/** Public ePerusteet page of a peruste. */
export const ePerusteetUrl = (id: number | string) => `https://eperusteet.opintopolku.fi/#/fi/ammatillinen/${id}/tiedot`;

export interface PerusteOption extends QualificationValidity {
  id: number;
  diaarinumero: string | null;
  educationCode: string | null;
}

/** Versions of the given peruste's qualification (same koulutuskoodi). */
export const sameQualification = (all: PerusteOption[], qualification: { id: number; educationCode: string | null }) =>
  all.filter(p => p.id === qualification.id || (qualification.educationCode && p.educationCode === qualification.educationCode));

/** Default choice: the given peruste and every version that has not expired. */
export const defaultPerusteIds = (options: PerusteOption[], currentId: number) =>
  new Set(options.filter(p => p.id === currentId || qualificationStatus(p) !== 'expired').map(p => p.id));
