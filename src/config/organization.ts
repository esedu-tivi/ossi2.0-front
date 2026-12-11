// The school whose documents OSSI makes (the opiskelutodistus). A logo is taken from
// src/assets/organization-logo.png (or .jpg) when that file exists; without it the name is shown.

export const ORGANIZATION = {
  name: 'Etelä-Savon ammattiopisto',
  /** "X opiskelee Etelä-Savon ammattiopistossa …" */
  nameInessive: 'Etelä-Savon ammattiopistossa',
  englishName: 'South Savo Vocational College',
  website: 'www.esedu.fi',
  /** Where documents are signed, by default: "Mikkelissä 4.12.2026". */
  defaultPlace: 'Mikkelissä',
  campuses: [
    { name: 'Mikkeli', street: 'Otavankatu 4', city: 'FI-50100 Mikkeli' },
    { name: 'Pieksämäki', street: 'Keskuskatu 34', city: 'FI-76100 Pieksämäki' },
  ],
};

const logos = import.meta.glob('/src/assets/organization-logo.{png,jpg,jpeg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** The logo's URL, when the file has been added. */
export const ORGANIZATION_LOGO_URL: string | null = Object.values(logos)[0] ?? null;
