// Logs a view the user opened to the activity log (#87): a project, a theme or a test's
// questions. Logged once when the view opens (the service logs the same view at most once
// a minute); an error is ignored, the view works without the log.
import { useEffect } from 'react';
import { useMutation } from '@apollo/client';
import { LOG_VIEW } from '@/graphql/ActivityLog';

export interface LoggedView {
  action: 'PROJECT_VIEW' | 'THEME_VIEW';
  projectId?: string | number | null;
  partId?: string | number | null;
  /** A teacher opening a student's project. */
  studentId?: string | number | null;
}

// The views logged lately, so that the same view is not sent twice at once (e.g. React's
// strict mode runs an effect twice, and the service could log both before seeing either).
const recentlyLogged = new Map<string, number>();
const RECENT_MS = 60 * 1000;

/** True when the view was sent within the last minute; otherwise marks it sent. */
export function alreadyLogged(key: string, now = Date.now()) {
  const sent = recentlyLogged.get(key);
  if (sent !== undefined && now - sent < RECENT_MS) return true;
  recentlyLogged.set(key, now);
  return false;
}

/** Logs the view when it is given and enabled; null logs nothing. */
export function useLogView(view: LoggedView | null, enabled = true) {
  const [logView] = useMutation(LOG_VIEW);
  const action = view?.action;
  const projectId = view?.projectId == null ? null : String(view.projectId);
  const partId = view?.partId == null ? null : String(view.partId);
  const studentId = view?.studentId == null ? null : String(view.studentId);

  useEffect(() => {
    if (!enabled || !action || (projectId === null && partId === null)) return;
    if (alreadyLogged([action, projectId, partId, studentId].join(':'))) return;
    logView({ variables: { action, projectId, partId, studentId } }).catch(() => undefined);
  }, [enabled, action, projectId, partId, studentId, logView]);
}
