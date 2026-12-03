import { useMsal } from '@azure/msal-react';

/** Logs out: from Microsoft, or for a dev login (no Microsoft account) back to the login page. */
export function useLogout() {
  const { instance } = useMsal();
  return () => {
    sessionStorage.clear();
    if (instance.getAllAccounts().length === 0) {
      window.location.assign('/');
      return;
    }
    instance.logoutRedirect();
  };
}
