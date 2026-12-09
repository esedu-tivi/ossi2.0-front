// All internships for teachers: counts, filters, links and search.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => ({ userId: '2', canReview: true }) }));

import AllInternships from '../AllInternships';

const person = (id: string, firstName: string, lastName: string) => ({ id, firstName, lastName });
const internship = (id: string, status: string, extra: object = {}) => ({
  id, status, startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T00:00:00Z',
  student: { ...person(`s${id}`, 'Olli', `Opiskelija${id}`), groupName: 'TVP24' },
  workplace: { id: `w${id}`, name: `Yritys ${id} Oy` },
  jobSupervisor: { ...person(`j${id}`, 'Matti', `Ohjaaja${id}`), email: null, phoneNumber: '0401234567' },
  teacher: person('2', 'Outi', 'Opettaja'),
  qualificationUnit: { id: '100', name: 'Ohjelmointi' },
  workdayCount: 3, unreviewedCount: 2, lastEntryAt: '2026-12-08T06:00:00Z',
  ...extra,
});
const internships = [
  internship('1', 'CURRENT'),
  internship('2', 'CURRENT', { workplace: { id: 'w1', name: 'Yritys 1 Oy' }, teacher: person('3', 'Toinen', 'Opettaja'), unreviewedCount: 0 }),
  internship('3', 'UPCOMING'),
  internship('4', 'ENDED'),
];

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}
const renderPage = () => render(
  <MemoryRouter initialEntries={['/internships']}>
    <Routes>
      <Route path="/internships" element={<AllInternships />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  sessionStorage.clear();
  vi.mocked(useQuery).mockReturnValue({ loading: false, data: { allInternships: { success: true, message: null, internships } } } as never);
});

describe('AllInternships', () => {
  it('shows the internships going on with their counts', () => {
    renderPage();
    expect(screen.getByText(/Käynnissä/, { selector: 'p' })).toHaveTextContent('Käynnissä 2 harjoittelujaksoa 1 työpaikassa · Ohjaajan hyväksyntää odottaa 2 työpäivää');
    expect(screen.getByRole('button', { name: 'Käynnissä (2)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Alkamassa (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Päättyneet (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kaikki (4)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Opiskelija1 Olli' })).toHaveAttribute('href', '/teacherdashboard/students/s1');
    expect(screen.getAllByRole('link', { name: 'Yritys 1 Oy' })[0]).toHaveAttribute('href', '/workplaces/w1');
    expect(screen.getByRole('link', { name: 'Ohjaaja1 Matti' })).toHaveAttribute('href', '/jobsupervisors/j1');
    expect(screen.queryByText('Opiskelija3 Olli')).not.toBeInTheDocument();
  });

  it('filters by status and by the own internships', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Päättyneet (1)' }));
    expect(screen.getByRole('link', { name: 'Opiskelija4 Olli' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Opiskelija1 Olli' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Käynnissä (2)' }));
    await user.click(screen.getByLabelText('Vain ne, joissa olen opettajana'));
    expect(screen.getByRole('button', { name: 'Käynnissä (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Opiskelija2 Olli' })).not.toBeInTheDocument();
  });

  it('searches by workplace and opens an internship\'s page', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText('Hae opiskelija, työpaikka tai ohjaaja'), 'Ohjaaja2');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    await user.click(within(rows[0]).getAllByRole('button', { name: 'Avaa' })[0]);
    expect(screen.getByTestId('where')).toHaveTextContent('/teacherdashboard/students/s2/internships/2');
  });

  it('tells when the list could not be loaded', () => {
    vi.mocked(useQuery).mockReturnValue({ loading: false, error: new Error('x') } as never);
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Harjoittelujaksoja ei voitu ladata.');
  });
});
