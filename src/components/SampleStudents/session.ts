// A mallioppilas's view runs in a browser tab of its own: the tab's login (sessionStorage) is
// the sample student's, and the staff member's own tab stays as it was.

/** The sample student of this tab, e.g. { firstName: 'Malli', lastName: 'Ohjelmistokehittäjä' }. */
export const SAMPLE_KEY = 'ossi.sample';

export interface SampleSession { firstName: string; lastName: string }

export const sampleOpenPath = (id: string) => `/sample-students/${encodeURIComponent(id)}/open`;

export function sampleSession(): SampleSession | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SAMPLE_KEY) ?? 'null');
    return value && typeof value.firstName === 'string' ? value : null;
  } catch {
    return null;
  }
}

/** Makes this tab the sample student's: the same keys as a login (auth-provider.tsx). */
export function startSampleSession(token: string, email: string, student: SampleSession) {
  sessionStorage.setItem('mutatedToken', token);
  sessionStorage.setItem('ossi.email', email);
  sessionStorage.setItem('ossi.authenticated', JSON.stringify(true));
  sessionStorage.setItem('ossi.role', JSON.stringify('student'));
  sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(student));
  sessionStorage.removeItem('ossi.afterLogin');
}

/** Ends the view: the tab closes, or if the browser keeps it open, goes to the login page. */
export function endSampleSession() {
  sessionStorage.clear();
  window.close();
  window.location.assign('/');
}
