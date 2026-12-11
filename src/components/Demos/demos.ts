// The näytöt list's data and its texts (DemosPage).

export interface Demo {
  studentId: string;
  firstName: string | null;
  lastName: string | null;
  groupName: string | null;
  advisor: { id: string; firstName: string; lastName: string } | null;
  projectId: string;
  projectName: string | null;
  duration: number | null;
  units: { id: string; name: string | null }[];
  status: string;
  startDate: string | null;
  deadline: string | null;
  returnedAt: string | null;
  reviewedAt: string | null;
}

export const STATUS_LABEL: Record<string, string> = {
  WORKING: 'Työn alla',
  REJECTED: 'Korjattavana',
  RETURNED: 'Odottaa arviointia',
  ACCEPTED: 'Hyväksytty',
};

const pad = (n: number) => String(n).padStart(2, '0');
/** Today as YYYY-MM-DD, in the browser's time zone. */
export const todayDay = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
/** Days from today to a YYYY-MM-DD day; negative when it is past. */
export const daysUntil = (day: string, today = todayDay()) =>
  Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
export const fiDay = (day: string) => { const [y, m, d] = day.split('-').map(Number); return `${d}.${m}.${y}`; };
export const fiTime = (iso: string) => new Date(iso).toLocaleDateString('fi-FI');

/** How far the deadline is, in words, for a näyttö not yet returned. */
export function deadlineText(days: number) {
  if (days < 0) return `${-days} pv myöhässä`;
  if (days === 0) return 'tänään';
  if (days === 1) return 'huomenna';
  return `${days} pv`;
}
