// The job supervisor's token (harjoittelujakso). It is kept in localStorage, apart from the
// teachers' and students' token in sessionStorage, so that the week's session lasts over
// closing the browser, and the supervisor pages never send a teacher's token or vice versa.
// The server checks the session on every request; the expiry here only saves a request.
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

const TOKEN_KEY = 'ossi.jobSupervisorToken';
const EXPIRES_KEY = 'ossi.jobSupervisorExpiresAt';

export const SUPERVISOR_HOME = '/tyopaikkaohjaaja';
export const SUPERVISOR_LOGIN = '/tyopaikkaohjaaja/kirjaudu';

export function saveSupervisorSession(jwt: string, expiresAt: string) {
  localStorage.setItem(TOKEN_KEY, jwt);
  localStorage.setItem(EXPIRES_KEY, expiresAt);
}

export function clearSupervisorSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
  supervisorClient.clearStore().catch(() => undefined);
}

/** The token while the session has not ended, otherwise null. */
export function getSupervisorToken(now = new Date()) {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiresAt = Date.parse(localStorage.getItem(EXPIRES_KEY) ?? '');
  if (!token || Number.isNaN(expiresAt) || expiresAt <= now.getTime()) return null;
  return token;
}

export const getSupervisorExpiresAt = () => localStorage.getItem(EXPIRES_KEY);

const graphqlUrl = import.meta.env.VITE_GRAPHQL_URL || '/graphql';

/** The Apollo client of the supervisor pages: sends only the supervisor's token. */
export const supervisorClient = new ApolloClient({
  link: new HttpLink({
    uri: graphqlUrl,
    fetch: (uri, options = {}) => {
      options.headers = { ...options.headers, Authorization: getSupervisorToken() ?? '' };
      return fetch(uri, options);
    },
  }),
  cache: new InMemoryCache(),
});

/** Finnish text for an error from the link or code login. */
export function loginErrorMessage(message: string | undefined) {
  switch (message) {
    case 'Link already used':
      return 'Linkki on jo käytetty. Pyydä kirjautumiskoodi sähköpostiisi.';
    case 'Link expired':
    case 'Invalid or expired link':
    case 'Invalid token':
    case 'Invalid link':
      return 'Linkki on vanhentunut tai virheellinen. Pyydä kirjautumiskoodi sähköpostiisi.';
    case undefined:
    case '':
      return 'Kirjautuminen epäonnistui. Yritä uudelleen.';
    default:
      return message;
  }
}
