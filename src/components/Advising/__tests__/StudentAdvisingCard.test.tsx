// The "Ohjaus" card on a student's HOKS tab: the vastuuohjaaja, the login limit and the HOKS
// discussions.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import StudentAdvisingCard from '../StudentAdvisingCard';
import type { StudentAdvising } from '../advising-types';

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const base: StudentAdvising = {
  studentId: '42',
  advisor: { id: '7', firstName: 'Olli', lastName: 'Opettaja' },
  advisorAssignedAt: daysAgo(300),
  inactivityAlertDays: 14,
  lastLoginAt: daysAgo(20),
  hoksDiscussions: [
    { id: '2', date: '2026-01-15', createdAt: '2026-01-15T10:00:00Z', recordedBy: { id: '7', firstName: 'Olli', lastName: 'Opettaja' } },
    { id: '1', date: '2025-08-20', createdAt: '2025-08-20T10:00:00Z', recordedBy: null },
  ],
  hoksDueAt: '2026-07-14',
};

const mutate = vi.fn();
const opName = (doc: { definitions: { kind: string; name?: { value: string } }[] }) =>
  doc.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;

function setup(advising: StudentAdvising = base) {
  vi.mocked(useQuery).mockImplementation(((doc: Parameters<typeof opName>[0]) => {
    switch (opName(doc)) {
      case 'StudentAdvising': return { data: { studentAdvising: { success: true, message: null, advising } } };
      case 'AdvisorOptions': return { data: { teacherProfiles: { profiles: [
        { userId: '7', firstName: 'Olli', lastName: 'Opettaja', teacherRole: 'TEACHER' },
        { userId: '8', firstName: 'Oona', lastName: 'Opo', teacherRole: 'COUNSELOR' },
      ] }, studentGroups: { studentGroups: [] } } };
      default: return { data: { me: { user: { id: '9' } } } };
    }
  }) as never);
}

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
  mutate.mockResolvedValue({ data: { result: { success: true, message: null, advising: base } } });
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
});

describe('StudentAdvisingCard', () => {
  it('shows the advisor, an absence over the limit and when the next HOKS discussion is due', () => {
    setup();
    render(<StudentAdvisingCard studentId="42" />);
    expect(screen.getByRole('combobox', { name: 'Vastuuohjaaja' })).toHaveTextContent('Olli Opettaja');
    expect(screen.getByText('Poissa')).toBeInTheDocument();
    expect(screen.getByText(/20 pv sitten/)).toBeInTheDocument();
    expect(screen.getByText('Viimeksi 15.1.2026')).toBeInTheDocument();
    expect(screen.getByText(/Kirjatut keskustelut \(2\)/)).toBeInTheDocument();
  });

  it('tells when the HOKS discussion is overdue', () => {
    setup({ ...base, hoksDueAt: daysAgo(3) });
    render(<StudentAdvisingCard studentId="42" />);
    expect(screen.getByText(/Myöhässä:/)).toBeInTheDocument();
  });

  it('sets the teacher as the advisor, picks another or removes the advisor', async () => {
    setup();
    const user = userEvent.setup();
    render(<StudentAdvisingCard studentId="42" />);

    await user.click(screen.getByRole('button', { name: 'Aseta minut' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', advisorId: '9' } });
    expect(addAlert).toHaveBeenCalledWith('Olet nyt opiskelijan vastuuohjaaja.', 'success');

    await user.click(screen.getByRole('combobox', { name: 'Vastuuohjaaja' }));
    await user.click(screen.getByRole('option', { name: 'Oona Opo' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', advisorId: '8' } });

    await user.click(screen.getByRole('button', { name: 'Poista vastuuohjaaja' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', advisorId: null } });
  });

  it('saves the login limit only when it changed', async () => {
    setup();
    const user = userEvent.setup();
    render(<StudentAdvisingCard studentId="42" />);
    expect(screen.queryByRole('button', { name: 'Tallenna' })).not.toBeInTheDocument();
    const input = screen.getByLabelText(/Ilmoitus vastuuohjaajalle/);
    await user.clear(input);
    await user.type(input, '30');
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', days: 30 } });
  });

  it('records a discussion and removes one', async () => {
    setup();
    const user = userEvent.setup();
    render(<StudentAdvisingCard studentId="42" />);
    const date = screen.getByLabelText('Keskustelun päivä');
    await user.clear(date);
    await user.type(date, '2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Kirjaa keskustelu' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', date: '2026-12-01' } });

    await user.click(screen.getByText(/Kirjatut keskustelut/));
    await user.click(screen.getByRole('button', { name: 'Poista keskustelu 20.8.2025' }));
    expect(mutate).toHaveBeenLastCalledWith({ variables: { studentId: '42', discussionId: '1' } });
  });

  it('shows why a change was refused', async () => {
    setup();
    mutate.mockResolvedValue({ data: { result: { success: false, message: 'Vastuuohjaajaksi voi asettaa vain hyväksytyn henkilökunnan jäsenen.', advising: null } } });
    const user = userEvent.setup();
    render(<StudentAdvisingCard studentId="42" />);
    await user.click(screen.getByRole('button', { name: 'Aseta minut' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Vastuuohjaajaksi voi asettaa vain');
  });
});
