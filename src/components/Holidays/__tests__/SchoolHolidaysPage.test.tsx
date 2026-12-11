// Ylläpito > Lomat: the school's holidays by school year, added, suggested, changed and removed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import SchoolHolidaysPage from '../SchoolHolidaysPage';

const holiday = (id: string, label: string, start: string, end: string) =>
  ({ id, label, start, end, updatedAt: '2026-08-01T00:00:00Z', updatedBy: null });
const holidays = [
  holiday('1', 'Joululoma', '2026-12-21', '2027-01-03'),
  holiday('2', 'Syysloma', '2026-10-12', '2026-10-18'),
  holiday('3', 'Koulutuspäivä', '2025-11-14', '2025-11-14'),
];
const add = vi.fn();
const update = vi.fn();
const remove = vi.fn();
const ok = (name: string) => async () => ({ data: { [name]: { success: true } } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
  vi.mocked(useQuery).mockImplementation((() => ({ loading: false, data: { schoolHolidays: { success: true, holidays } } })) as unknown as typeof useQuery);
  vi.mocked(useMutation).mockImplementation(((mutation: { definitions: { kind: string; name?: { value: string } }[] }) => {
    const name = mutation.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;
    return [name === 'AddSchoolHolidays' ? add : name === 'UpdateSchoolHoliday' ? update : remove, { loading: false }];
  }) as unknown as typeof useMutation);
  add.mockImplementation(ok('addSchoolHolidays'));
  update.mockImplementation(ok('updateSchoolHoliday'));
  remove.mockImplementation(ok('removeSchoolHoliday'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SchoolHolidaysPage', () => {
  it('lists holidays by school year, newest first, and tells the years without any', () => {
    render(<SchoolHolidaysPage />);
    const years = screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent);
    expect(years).toEqual(['Lukuvuosi 2026–2027', 'Lukuvuosi 2025–2026']);
    const current = screen.getByRole('region', { name: 'Lukuvuosi 2026–2027' });
    expect(within(current).getAllByRole('listitem').map(li => li.textContent)).toEqual([
      expect.stringContaining('Syysloma12.10.2026 – 18.10.20267 pv, joista koulupäiviä 5'),
      // Jouluaatto, joulupäivä and uudenvuodenpäivä are public holidays anyway.
      expect.stringContaining('Joululoma21.12.2026 – 3.1.202714 pv, joista koulupäiviä 7'),
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Lukuvuoden 2027–2028 lomia ei ole vielä syötetty.');
  });

  it('adds a holiday, and the suggestions missing from a school year', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<SchoolHolidaysPage />);
    await user.type(screen.getByLabelText('Nimi'), 'Koulutuspäivä');
    fireEvent.change(screen.getByLabelText('Alkaa'), { target: { value: '2027-01-07' } });
    fireEvent.change(screen.getByLabelText('Päättyy'), { target: { value: '2027-01-07' } });
    await user.click(screen.getByRole('button', { name: 'Lisää' }));
    expect(add).toHaveBeenCalledWith({ variables: { holidays: [{ label: 'Koulutuspäivä', start: '2027-01-07', end: '2027-01-07' }] } });

    await user.selectOptions(screen.getByLabelText('Ehdotukset lukuvuodelle'), '2026');
    await user.click(screen.getByRole('button', { name: 'Lisää ehdotukset' }));
    // Syysloma and joululoma are there already.
    expect(add).toHaveBeenLastCalledWith({ variables: { holidays: [
      { label: 'Talviloma', start: '2027-03-01', end: '2027-03-07' },
      { label: 'Kesäloma', start: '2027-06-07', end: '2027-08-15' },
    ] } });
  });

  it('changes and removes a holiday', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<SchoolHolidaysPage />);
    await user.click(screen.getByRole('button', { name: 'Muokkaa: Joululoma 21.12.2026' }));
    fireEvent.change(screen.getAllByLabelText('Alkaa')[1], { target: { value: '2026-12-19' } });
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(update).toHaveBeenCalledWith({ variables: { id: '1', holiday: { label: 'Joululoma', start: '2026-12-19', end: '2027-01-03' } } });

    await user.click(screen.getByRole('button', { name: 'Poista: Syysloma 12.10.2026' }));
    await user.click(screen.getByRole('button', { name: 'Poista' }));
    expect(remove).toHaveBeenCalledWith({ variables: { id: '2' } });
    expect(addAlert).toHaveBeenCalledWith('Syysloma poistettu.', 'success');
  });
});
