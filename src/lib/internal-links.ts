// OSSI's own links in themes and projects (issue #60): "/themes/<id>" and "/projects/<id>".
// The app sends them to the teacher's or the student's page by the user's role.

export type InternalLinkKind = 'theme' | 'project';

export const internalLink = (kind: InternalLinkKind, id: string | number) =>
  `/${kind === 'theme' ? 'themes' : 'projects'}/${id}`;

/** The theme or project of a link, or null for another address. */
export function parseInternalLink(href: string | null | undefined): { kind: InternalLinkKind; id: string } | null {
  const match = /^\/(themes|projects)\/(\d+)\/?$/.exec(href ?? '');
  if (!match) return null;
  return { kind: match[1] === 'themes' ? 'theme' : 'project', id: match[2] };
}

/** A web address as typed: "esedu.fi" becomes "https://esedu.fi"; null when not a usable address. */
export function normalizeWebAddress(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(value)) return value;
  const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return withProtocol;
  } catch {
    return null;
  }
}
