import { useMsal } from '@azure/msal-react';
import { endSampleSession, sampleSession } from '@/components/SampleStudents/session';

/**
 * Logs out: from Microsoft, or for a dev login (no Microsoft account) back to the login page.
 * A mallioppilas's tab only closes: the staff member stays logged in to Microsoft and OSSI.
 */
export function useLogout() {
  const { instance } = useMsal();
  return () => {
    if (sampleSession()) {
      endSampleSession();
      return;
    }
    sessionStorage.clear();
    if (instance.getAllAccounts().length === 0) {
      window.location.assign('/');
      return;
    }
    instance.logoutRedirect();
  };
}
