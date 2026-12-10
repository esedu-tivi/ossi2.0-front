// "Omat ohjattavat": the teacher's advisees, those needing attention, and a group's advisor.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import MyAdvisees from '../MyAdvisees';

const advisees = [
  { studentId: '1', firstName: 'Aino', lastName: 'Aktiivinen', groupName: 'TVT25', lastLoginAt: new Date().toISOString(), inactivityAlertDays: 14, inactive: false, lastHoksDiscussion: '2026-11-01', hoksDueAt: '2027-04-30', hoksOverdue: false },
  { studentId: '2', firstName: 'Paavo', lastName: 'Poissa', groupName: 'TVT25', lastLoginAt: '2026-10-01T08:00:00Z', inactivityAlertDays: 14, inactive: true, lastHoksDiscussion: null, hoksDueAt: '2026-06-01', hoksOverdue: true },
];

const mutate = vi.fn();
const opName = (doc: { definitions: { kind: string; name?: { value: string } }[] }) =>
  doc.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
  vi.mocked(useQuery).mockImplementation(((doc: Parameters<typeof opName>[0]) => {
    switch (opName(doc)) {
      case 'MyAdvisees': return { data: { myAdvisees: { success: true, message: null, advisees } }, loading: false };
      case 'AdvisorOptions': return { data: {
        teacherProfiles: { profiles: [{ userId: '9', firstName: 'Minä', lastName: 'Itse', teacherRole: 'TEACHER' }, { userId: '8', firstName: 'Oona', lastName: 'Opo', teacherRole: 'COUNSELOR' }] },
        studentGroups: { studentGroups: [{ id: '3', groupId: 'TVT25', studentCount: 18 }] },
      } };
      default: return { data: { me: { user: { id: '9' } } } };
    }
  }) as never);
});

const renderPage = () => render(<MemoryRouter><MyAdvisees /></MemoryRouter>);

describe('MyAdvisees', () => {
  it('lists the advisees with links, and those needing attention on their own', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText('2 ohjattavaa')).toBeInTheDocument();
    expect(screen.getByText('· 1 vaatii huomiota')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aino Aktiivinen' })).toHaveAttribute('href', '/teacherdashboard/students/1');
    const paavo = screen.getByRole('link', { name: 'Paavo Poissa' }).closest('tr')!;
    expect(within(paavo).getByText('Poissa')).toBeInTheDocument();
    expect(paavo).toHaveTextContent('Ei kirjattu');
    expect(paavo).toHaveTextContent('myöhässä 1.6.2026');

    await user.click(screen.getByRole('button', { name: 'Vaatii huomiota' }));
    expect(screen.queryByRole('link', { name: 'Aino Aktiivinen' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Paavo Poissa' })).toBeInTheDocument();
  });

  it('sets the teacher as the advisor of a whole group by default', async () => {
    mutate.mockResolvedValue({ data: { setGroupAdvisor: { success: true, message: null, changed: 17, students: 18 } } });
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole('combobox', { name: 'Vastuuohjaaja' })).toHaveTextContent('Minä Itse');
    expect(screen.getByRole('button', { name: 'Aseta' })).toBeDisabled();

    await user.click(screen.getByRole('combobox', { name: 'Ryhmä' }));
    await user.click(screen.getByRole('option', { name: 'TVT25 (18)' }));
    await user.click(screen.getByRole('button', { name: 'Aseta' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { groupId: '3', advisorId: '9' } });
    expect(addAlert).toHaveBeenCalledWith('Minä Itse on nyt ryhmän TVT25 vastuuohjaaja (17 uutta opiskelijaa).', 'success');
  });

  it('tells when there are no advisees yet', () => {
    vi.mocked(useQuery).mockImplementation(((doc: Parameters<typeof opName>[0]) =>
      opName(doc) === 'MyAdvisees' ? { data: { myAdvisees: { success: true, message: null, advisees: [] } }, loading: false } : { data: undefined }) as never);
    renderPage();
    expect(screen.getByText(/Sinulla ei ole vielä ohjattavia/)).toBeInTheDocument();
  });
});
