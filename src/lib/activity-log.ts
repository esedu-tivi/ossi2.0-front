// The activity log's actions in Finnish, their extra information and the links to their
// targets (#87). The actions are listed in ossi-api's prisma-orm/activity.ts.

export interface ActivityUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  scope: string | null;
}

export interface ActivityEntry {
  id: string;
  createdAt: string;
  action: string;
  /** Extra information as a JSON string. */
  details: string | null;
  user: ActivityUser | null;
  subject: ActivityUser | null;
  project: { id: string; name: string | null } | null;
  part: { id: string; name: string | null } | null;
}

export const ACTION_LABEL: Record<string, string> = {
  LOGIN: 'Kirjautui',
  FIRST_LOGIN: 'Kirjautui ensimmäisen kerran',
  LOGIN_FAILED: 'Kirjautuminen epäonnistui',
  PROJECT_START: 'Aloitti projektin',
  PROJECT_CANCEL: 'Perui projektin valinnan',
  PROJECT_RETURN: 'Palautti projektin',
  PROJECT_RETURN_CANCEL: 'Perui palautuksen',
  PROJECT_ACCEPT: 'Projekti hyväksyttiin',
  PROJECT_REJECT: 'Projekti palautettiin korjattavaksi',
  PROJECT_MARK_DONE: 'Projekti kuitattiin aiemmin tehdyksi',
  QUIZ_ATTEMPT: 'Vastasi testiin',
  TEAM_JOIN: 'Liittyi ryhmään',
  TEAM_LEAVE: 'Poistui ryhmästä',
  EXTERNAL_RESULT: 'Ulkoisen tarkistuksen tulos',
  COMPETENCE_ACKNOWLEDGE: 'Osaamisia kuitattiin',
  COMPETENCE_ACKNOWLEDGE_CANCEL: 'Osaamisen kuittaus peruttiin',
  HOKS_UNIT_ADD: 'Tutkinnon osa lisättiin HOKSiin',
  HOKS_UNIT_REMOVE: 'Tutkinnon osa poistettiin HOKSista',
  HOKS_COMPLETION_CHANGE: 'Suoritustapa vaihdettiin',
  EXTERNAL_SERVICE_ADD: 'Ulkoinen palvelu lisättiin',
  EXTERNAL_SERVICE_UPDATE: 'Ulkoista palvelua muutettiin',
  EXTERNAL_SERVICE_REMOVE: 'Ulkoinen palvelu poistettiin',
  SAMPLE_STUDENT_OPEN: 'Mallioppilaan näkymä avattiin',
  SAMPLE_STUDENT_RESET: 'Mallioppilas palautettiin alkutilaan',
  STAFF_APPROVE: 'Tunnus hyväksyttiin',
  STAFF_ROLE_CHANGE: 'Rooli muuttui',
  STAFF_ARCHIVE: 'Tunnus hylättiin',
  STAFF_RESTORE: 'Tunnus palautettiin',
  PROJECT_VIEW: 'Avasi projektin',
  THEME_VIEW: 'Avasi teeman',
  JOB_SUPERVISOR_LINK_SENT: 'Lähetti työpaikkaohjaajalle kirjautumislinkin',
  JOB_SUPERVISOR_ACCESS_REVOKE: 'Katkaisi työpaikkaohjaajan kirjautumiset',
  INTERNSHIP_VIEW: 'Työpaikkaohjaaja avasi harjoittelujakson',
  ADVISOR_SET: 'Vastuuohjaaja vaihtui',
  ADVISOR_INACTIVITY_DAYS: 'Poissaolon ilmoitusraja muuttui',
  HOKS_DISCUSSION_ADD: 'HOKS-keskustelu kirjattiin',
  HOKS_DISCUSSION_REMOVE: 'HOKS-keskustelun kirjaus poistettiin',
  STUDY_SCHEDULE_CREATE: 'Etenemissuunnitelma tehtiin',
  STUDY_SCHEDULE_UPDATE: 'Etenemissuunnitelmaa muutettiin',
  STUDY_SCHEDULE_REMOVE: 'Etenemissuunnitelma poistettiin',
  STUDY_CERTIFICATE_PRINT: 'Opiskelutodistus tehtiin',
};

export const actionLabel = (action: string) => ACTION_LABEL[action] ?? action;

/** The action filter's choices; a group filters by several actions. */
export const ACTION_FILTERS: { value: string; label: string; staffOnly?: boolean }[] = [
  { value: 'LOGIN,FIRST_LOGIN,LOGIN_FAILED', label: 'Kirjautumiset' },
  { value: 'PROJECT_START,PROJECT_CANCEL,PROJECT_RETURN,PROJECT_RETURN_CANCEL,PROJECT_ACCEPT,PROJECT_REJECT,PROJECT_MARK_DONE', label: 'Projektien tapahtumat' },
  { value: 'QUIZ_ATTEMPT,EXTERNAL_RESULT', label: 'Testit ja ulkoiset tarkistukset' },
  { value: 'TEAM_JOIN,TEAM_LEAVE', label: 'Ryhmätyöt' },
  { value: 'COMPETENCE_ACKNOWLEDGE,COMPETENCE_ACKNOWLEDGE_CANCEL,HOKS_UNIT_ADD,HOKS_UNIT_REMOVE,HOKS_COMPLETION_CHANGE', label: 'Osaamiset ja HOKS' },
  { value: 'PROJECT_VIEW,THEME_VIEW', label: 'Avatut näkymät' },
  { value: 'ADVISOR_SET,ADVISOR_INACTIVITY_DAYS,HOKS_DISCUSSION_ADD,HOKS_DISCUSSION_REMOVE,STUDY_SCHEDULE_CREATE,STUDY_SCHEDULE_UPDATE,STUDY_SCHEDULE_REMOVE,STUDY_CERTIFICATE_PRINT', label: 'Ohjaus' },
  { value: 'INTERNSHIP_VIEW,JOB_SUPERVISOR_LINK_SENT,JOB_SUPERVISOR_ACCESS_REVOKE', label: 'Harjoittelujaksot' },
  { value: 'STAFF_APPROVE,STAFF_ROLE_CHANGE,STAFF_ARCHIVE,STAFF_RESTORE', label: 'Henkilökunta', staffOnly: true },
  { value: 'EXTERNAL_SERVICE_ADD,EXTERNAL_SERVICE_UPDATE,EXTERNAL_SERVICE_REMOVE', label: 'Ulkoiset palvelut', staffOnly: true },
  { value: 'SAMPLE_STUDENT_OPEN,SAMPLE_STUDENT_RESET', label: 'Mallioppilaat', staffOnly: true },
];

/** Actions done by the student themselves count as their activity (not e.g. a teacher's review). */
export const STUDENT_ACTIVITY = 'LOGIN,FIRST_LOGIN,PROJECT_START,PROJECT_CANCEL,PROJECT_RETURN,PROJECT_RETURN_CANCEL,QUIZ_ATTEMPT,TEAM_JOIN,TEAM_LEAVE,PROJECT_VIEW,THEME_VIEW';

const ROLE: Record<string, string> = { ADMIN: 'pääkäyttäjä', TEACHER: 'opettaja', COUNSELOR: 'opo', PENDING: 'odottaa hyväksyntää' };
const METHOD: Record<string, string> = { PROJECT: 'projektilla', RECOGNITION: 'tunnistamalla', WORKPLACE: 'työpaikalla' };
const LOGIN_METHOD: Record<string, string> = { microsoft: 'Microsoft', dev: 'kehityskirjautuminen', 'magic-link': 'kirjautumislinkki' };

const parse = (details: string | null): Record<string, unknown> => {
  if (!details) return {};
  try {
    const value = JSON.parse(details);
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
};

/** The extra information of an entry as short Finnish phrases. */
const COMPLETION: Record<string, string> = { FULL_COMPLETION: 'koko tutkinto', PARTIAL_COMPLETION: 'tutkinnon osia' };

export function describeDetails(entry: Pick<ActivityEntry, 'action' | 'details'>): string[] {
  const d = parse(entry.details);
  const out: string[] = [];
  if (d.automatic) out.push('automaattisesti');
  if (d.team || d.teamId) out.push('ryhmätyö');
  if (d.leftTeam) out.push('poistui samalla ryhmästä');
  if (d.created) out.push('perusti ryhmän');
  if (d.movedFrom) out.push('siirrettiin toisesta ryhmästä');
  if (typeof d.score === 'number') out.push(`${d.score} %`);
  if (d.passed === true) out.push('läpi');
  if (d.passed === false) out.push('ei läpi');
  if (typeof d.acknowledged === 'number' && d.acknowledged > 0) out.push(`kuitattu ${d.acknowledged} ${d.acknowledged === 1 ? 'osaaminen' : 'osaamista'}`);
  if (Array.isArray(d.competenceIds) && entry.action === 'COMPETENCE_ACKNOWLEDGE') out.push(`${d.competenceIds.length} ${d.competenceIds.length === 1 ? 'osaaminen' : 'osaamista'}`);
  if (d.qualificationUnitId && entry.action.startsWith('COMPETENCE')) out.push('koko tutkinnon osa');
  if (typeof d.method === 'string') out.push(METHOD[d.method] ?? LOGIN_METHOD[d.method] ?? d.method);
  if (typeof d.from === 'string' && typeof d.to === 'string') out.push(`${ROLE[d.from] ?? COMPLETION[d.from] ?? d.from} → ${ROLE[d.to] ?? COMPLETION[d.to] ?? d.to}`);
  if (typeof d.reason === 'string') out.push(d.reason);
  if (entry.action.startsWith('EXTERNAL_SERVICE') && typeof d.name === 'string') out.push(`${d.name} (${String(d.slug ?? '')})`);
  if (typeof d.email === 'string') out.push(d.email);
  if (entry.action === 'ADVISOR_SET' && d.advisorId == null) out.push('vastuuohjaaja poistettiin');
  if (entry.action === 'ADVISOR_SET' && d.groupId != null) out.push('koko ryhmälle');
  if (entry.action === 'ADVISOR_INACTIVITY_DAYS' && typeof d.days === 'number') out.push(d.days === 0 ? 'ilmoitukset pois' : `${d.days} päivää`);
  if (entry.action.startsWith('HOKS_DISCUSSION') && typeof d.date === 'string') out.push(new Date(`${d.date}T12:00:00`).toLocaleDateString('fi-FI'));
  return out;
}

export const personName = (user: ActivityUser | null) =>
  user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || `Käyttäjä ${user.id}` : 'Järjestelmä';

/** The links to a project or a theme: a student opens their own pages, a teacher the curriculum's. */
export const targetLink = (kind: 'project' | 'part', id: string, viewer: 'student' | 'teacher') =>
  viewer === 'student'
    ? `/studentdashboard/${kind === 'project' ? 'projects' : 'themes'}/${id}`
    : kind === 'project' ? `/teacherprojects/${id}` : `/qualificationunitparts/${id}`;

/** The start of a day given as yyyy-mm-dd, or the end of it, as an ISO time in local time. */
export const dayBoundary = (day: string, end = false) => {
  if (!day) return undefined;
  const date = new Date(`${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) return undefined;
  if (end) date.setDate(date.getDate() + 1);
  return new Date(date.getTime() - (end ? 1 : 0)).toISOString();
};
