import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});

import GroupWorksOverview from '../GroupWorksOverview';

const project = { id: '9', name: 'Verkon suunnittelu', groupMin: 3, groupMax: 4 };
const member = (id: string, firstName: string) => ({ studentId: id, firstName, lastName: 'Testi', groupName: 'TVT25' });

describe('GroupWorksOverview (#79)', () => {
  it('shows the teams waiting for team mates and how many are still needed', () => {
    vi.mocked(useQuery).mockReturnValue({ data: { groupWorkTeams: { teams: [
      { id: '1', status: 'WAITING', createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(), startedAt: null, project, members: [member('1', 'Aino')] },
      { id: '2', status: 'STARTED', createdAt: '2026-12-01T08:00:00Z', startedAt: '2026-12-01T09:00:00Z', project, members: [member('2', 'Eino'), member('3', 'Iina'), member('4', 'Olli')] },
    ] } } } as never);
    render(<MemoryRouter><GroupWorksOverview /></MemoryRouter>);
    expect(screen.getByText('Odottaa tiimikaveria (1)')).toBeInTheDocument();
    expect(screen.getByText('Aino Testi (TVT25)')).toBeInTheDocument();
    expect(screen.getByText(/tarvitaan 2 jäsentä/)).toBeInTheDocument();
    expect(screen.getByText('odottanut 3 pv')).toBeInTheDocument();
    expect(screen.getByText('Työn alla (1)')).toBeInTheDocument();
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/teacherprojects/9');
  });

  it('is shown also without group works, telling where they appear', () => {
    vi.mocked(useQuery).mockReturnValue({ data: { groupWorkTeams: { teams: [] } } } as never);
    render(<MemoryRouter><GroupWorksOverview /></MemoryRouter>);
    expect(screen.getByText('Ryhmätyöt')).toBeInTheDocument();
    expect(screen.getByText(/Ei vielä ryhmätöitä/)).toBeInTheDocument();
  });
});
