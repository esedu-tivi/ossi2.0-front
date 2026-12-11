import { describe, expect, it } from 'vitest';
import { certificateDefaults, qualificationPartitive } from '../certificate';
import { certificateDocument, fileName, scheduleDocument } from '@/lib/study-schedule-pdf';
import type { ScheduleDraft } from '@/lib/study-schedule';

describe('certificateDefaults', () => {
  const data = certificateDefaults({
    firstName: 'Maija', lastName: 'Meikäläinen',
    qualificationName: 'Tieto- ja viestintätekniikan perustutkinto',
    studiesStartDate: '2024-11-04', graduation: '2027-05-28',
    units: [
      { id: 1, name: 'Tieto- ja viestintätekniikan perustehtävät', scope: 25 },
      { id: 2, name: 'Ohjelmointi', scope: 45 },
      { id: 3, name: 'Ohjelmistokehittäjänä toimiminen', scope: 45 },
    ],
    completedUnitIds: new Set(['1']),
    unitEnds: new Map([['2', '2027-02-08']]),
    signer: { name: 'Olli Opettaja', phone: '040 123' },
  });

  it('fills in the student, the qualification and the dates', () => {
    expect(data.intro).toBe('Maija Meikäläinen opiskelee Etelä-Savon ammattiopistossa tieto- ja viestintätekniikan perustutkintoa. '
      + 'Opinnot ovat alkaneet 4.11.2024 ja arvioitu valmistuminen on 28.5.2027.');
    expect(data.vocationalHeading).toBe('Ammatilliset tutkinnon osat 115 osp:');
    expect(data.signerName).toBe('Olli Opettaja');
    expect(data.signerPhone).toBe('040 123');
  });

  it('a unit acknowledged is done, a planned one ends in a month, others wait for the teacher', () => {
    expect(data.units.map(u => [u.name, u.scope, u.status])).toEqual([
      ['Tieto- ja viestintätekniikan perustehtävät', '25', 'suoritettu'],
      ['Ohjelmointi', '45', 'helmikuu 2027'],
      ['Ohjelmistokehittäjänä toimiminen', '45', ''],
    ]);
  });

  it('without dates the intro has only the qualification', () => {
    const only = certificateDefaults({ firstName: 'A', lastName: 'B', units: [], completedUnitIds: new Set(), unitEnds: new Map(), graduation: '2027-01-29' });
    expect(only.intro).toBe('A B opiskelee Etelä-Savon ammattiopistossa tutkintoa. Arvioitu valmistuminen on 29.1.2027.');
    expect(qualificationPartitive('Ohjelmistotuotannon ammattitutkinto')).toBe('ohjelmistotuotannon ammattitutkintoa');
  });

  it('the certificate document leaves out empty sections', () => {
    const doc = certificateDocument({ ...data, common: 'suoritettu 21 osp\n\nloput 14 osp huhtikuu 2027', commonNote: '' }, null);
    const text = JSON.stringify(doc.content);
    expect(text).toContain('Opiskelutodistus');
    expect(text).toContain('loput 14 osp huhtikuu 2027');
    expect(text).toContain('Mikkelissä');
    const withoutCommon = JSON.stringify(certificateDocument({ ...data, common: ' ' }, null).content);
    expect(withoutCommon).not.toContain('Yhteiset tutkinnon osat');
  });
});

describe('scheduleDocument', () => {
  it('has the rows and holidays as in the table, and a safe file name', () => {
    const draft: ScheduleDraft = {
      title: 'Suunnitelma lukuvuotta 2026–2027 varten', startDate: '2026-12-14', studiesStartDate: null, notes: 'Sovittu.',
      rows: [
        { key: 'a', kind: 'PROJECT', projectId: '1', unitId: null, theme: 'OHJ2', label: 'Python tiimityö', days: 5, note: 'Tiimi' },
        { key: 'b', kind: 'DEMO', projectId: null, unitId: null, theme: 'OHJ', label: 'Näyttö', days: 20, note: '' },
      ],
      breaks: [],
    };
    const holidays = [{ key: 'j', label: 'Joululoma', start: '2026-12-21', end: '2027-01-03' }];
    const doc = scheduleDocument(draft, holidays, { firstName: 'Maija', lastName: 'Meikäläinen', groupId: 'TVT24' });
    const text = JSON.stringify(doc.content);
    expect(text).toContain('Opiskelija: Maija Meikäläinen (TVT24)');
    expect(text.indexOf('Python tiimityö')).toBeLessThan(text.indexOf('Joululoma 21.12.–3.1.2027'));
    expect(text.indexOf('Joululoma')).toBeLessThan(text.indexOf('Näyttö'));
    expect(text).toContain('18.12.2026');
    expect(text).toContain('Sovittu.');
    expect(fileName('Etenemissuunnitelma', 'Meikä/läinen', 'Maija Liisa', '2026-12-11')).toBe('Etenemissuunnitelma-Meikäläinen-Maija-Liisa-2026-12-11.pdf');
  });
});
