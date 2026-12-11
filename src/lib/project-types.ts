// The types of projects (issue #77) and their names.
import type { ProjectType } from '@/types';

export const PROJECT_TYPES: ProjectType[] = ['NORMAL', 'QUICK_TEST', 'GROUP', 'TEST', 'EXTERNAL', 'DEMO'];

export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  NORMAL: 'Projekti',
  QUICK_TEST: 'Pikatesti',
  GROUP: 'Ryhmätyö',
  TEST: 'Testi',
  EXTERNAL: 'Ulkoinen tehtävä',
  DEMO: 'Näyttö',
};

export const PROJECT_TYPE_DESCRIPTION: Record<ProjectType, string> = {
  NORMAL: 'Opiskelija suunnittelee, tekee ja palauttaa projektin opettajan arvioitavaksi.',
  QUICK_TEST: 'Monivalintakysymykset, jotka tarkistetaan heti. Hyväksytty tulos hyväksyy projektin.',
  GROUP: 'Tehdään ryhmässä: opiskelija liittyy odottavaan ryhmään tai perustaa oman. Suunnitelma, raportti, palautus ja arvio ovat koko ryhmän.',
  TEST: 'Teeman lopputesti: monivalinta- ja avoimia kysymyksiä. Avautuu, kun teeman muut projektit on tehty tai opettaja avaa sen.',
  EXTERNAL: 'Tarkistetaan toisessa järjestelmässä, esimerkiksi GitHub Actionsissa, joka lähettää tuloksen OSSIin. Hyväksytty tulos hyväksyy projektin.',
  DEMO: 'Tutkinnon osan näyttö: tehdään ja palautetaan kuten projekti. Avautuu, kun tutkinnon osan muut projektit on hyväksytty tai opettaja avaa sen. Aloittaessa näytölle tulee deadline keston mukaan.',
};

/** The types that can be chosen now; the others come in their own issues. */
export const AVAILABLE_PROJECT_TYPES: ProjectType[] = ['NORMAL', 'QUICK_TEST', 'TEST', 'GROUP', 'EXTERNAL', 'DEMO'];

/** Answered with questions, not returned with a report. */
export const isQuizType = (type?: ProjectType | null) => type === 'QUICK_TEST' || type === 'TEST';
