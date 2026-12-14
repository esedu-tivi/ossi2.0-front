/** OSSI's address that signs the user in to a service; also the services' own login buttons lead here. */
export const launchPath = (slug: string) => `/launch/${encodeURIComponent(slug)}`;

/** Where to go after logging in, when a service's login button led to OSSI without a login. */
export const AFTER_LOGIN = 'ossi.afterLogin';
