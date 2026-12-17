export type FeedbackKind = 'BUG' | 'IDEA' | 'OTHER';
export type FeedbackStatus = 'NEW' | 'ISSUE_CREATED' | 'CLOSED';

export interface FeedbackUser { id: string; firstName: string; lastName: string; scope?: string | null }

export interface Feedback {
  id: string;
  kind: FeedbackKind;
  title: string;
  description: string;
  pagePath: string | null;
  userAgent: string | null;
  status: FeedbackStatus;
  issueNumber: number | null;
  issueUrl: string | null;
  handledAt: string | null;
  createdAt: string;
  sender?: FeedbackUser | null;
  handledBy?: FeedbackUser | null;
}

export const KIND_LABELS: Record<FeedbackKind, string> = { BUG: 'Bugi', IDEA: 'Kehitysidea', OTHER: 'Muu palaute' };
export const STATUS_LABELS: Record<FeedbackStatus, string> = { NEW: 'Uusi', ISSUE_CREATED: 'Kehitystehtävä tehty', CLOSED: 'Käsitelty' };
/** The repository's labels for a kind, as the API gives them. */
export const GITHUB_LABELS: Record<FeedbackKind, string[]> = { BUG: ['bug'], IDEA: ['enhancement'], OTHER: [] };

const date = (value: string) => new Date(value).toLocaleString('fi-FI', { dateStyle: 'short', timeStyle: 'short' });
export const formatDate = date;

/** The issue's text: the description and the details, never the sender. The admin edits it before sending. */
export function issueDraft(feedback: Feedback) {
  const details = [
    `**Tyyppi:** ${KIND_LABELS[feedback.kind]}`,
    feedback.pagePath ? `**Sivu:** \`${feedback.pagePath}\`` : null,
    feedback.userAgent ? `**Selain:** ${feedback.userAgent}` : null,
    `**Lähetetty:** ${date(feedback.createdAt)}`,
  ].filter(Boolean);
  return `${feedback.description}\n\n---\n${details.join('\n')}\n\n_OSSIn palautelomakkeelta (palaute #${feedback.id})._`;
}

/** GitHub's new issue page, filled in: for an OSSI without GITHUB_FEEDBACK_TOKEN. */
export function newIssueUrl(repo: string, kind: FeedbackKind, title: string, body: string) {
  const params = new URLSearchParams({ title, body });
  if (GITHUB_LABELS[kind].length) params.set('labels', GITHUB_LABELS[kind].join(','));
  return `https://github.com/${repo}/issues/new?${params}`;
}
