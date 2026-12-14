// Projektit > Työn alla: projects by how late, their students and teams, filtered.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});

import ProjectWorkView from '../ProjectWorkView';
import type { Work } from '../project-work';

const work = (overrides: Partial<Work>): Work => ({
  studentId: '1', firstName: 'Maija', lastName: 'Meikäläinen', groupId: '5', groupName: 'TVT24',
  projectId: '10', projectName: 'Verkkosivu', projectType: 'NORMAL', duration: 5, status: 'WORKING',
  startDate: '2026-12-01T08:00:00', deadlineDate: null, returnedAt: null, team: null, ...overrides,
});
const team = { id: '3', members: [{ studentId: '2', firstName: 'Ville', lastName: 'Virta' }, { studentId: '3', firstName: 'Olga', lastName: 'Muu' }] };
const works = [
  work({}),
  work({ studentId: '2', firstName: 'Ville', lastName: 'Virta', projectId: '20', projectName: 'Ryhmäsivusto', projectType: 'GROUP', deadlineDate: '2026-12-20T00:00:00', team }),
];
let variables: Record<string, unknown> | undefined;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-11T10:00:00'));
  vi.mocked(useQuery).mockImplementation(((query: { definitions: { kind: string; name?: { value: string } }[] }, options?: { variables?: Record<string, unknown> }) => {
    const name = query.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;
    if (name === 'SchoolHolidays') return { data: { schoolHolidays: { success: true, message: null, holidays: [] } } };
    if (name === 'ProjectWorkGroups') return { data: { studentGroups: { studentGroups: [{ id: '5', groupId: 'TVT24' }, { id: '6', groupId: 'TVT25' }] } } };
    variables = options?.variables;
    return { loading: false, data: { projectWork: { success: true, message: null, work: works } } };
  }) as unknown as typeof useQuery);
});

afterEach(() => {
  vi.useRealTimers();
});

const show = () => render(<MemoryRouter><ProjectWorkView /></MemoryRouter>);

describe('ProjectWorkView', () => {
  it('lists the projects, the late first, and opens one to its students', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-11T10:00:00'));
    const user = userEvent.setup();
    show();
    expect(screen.getByRole('status')).toHaveTextContent('2 projektia työn alla, 2 opiskelijaa · 1 myöhässä');
    const triggers = screen.getAllByRole('button', { name: /: tekijät$/ });
    expect(triggers.map(t => t.getAttribute('aria-label'))).toEqual(['Verkkosivu: tekijät', 'Ryhmäsivusto: tekijät']);
    expect(screen.getByText('1 myöhässä')).toBeInTheDocument();

    await user.click(triggers[0]);
    const row = screen.getAllByRole('row')[1];
    expect(row).toHaveTextContent('Maija MeikäläinenTVT241.12.20267.12.2026 arvio4 pv myöhässä');
    expect(row).toHaveTextContent('Myöhässä');

    // A group work: its team, with a member of another group dimmed.
    await user.click(triggers[1]);
    const teamTable = screen.getAllByRole('table')[1];
    expect(within(teamTable).getByRole('columnheader', { name: 'Ryhmätyön tekijät' })).toBeInTheDocument();
    expect(within(teamTable).getAllByRole('link').map(l => l.textContent)).toEqual(['Ville Virta', 'Olga Muu']);
    expect(within(teamTable).getAllByRole('row')[1]).toHaveTextContent('20.12.2026 deadline9 pv');
  });

  it('filters by group, search and late', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    show();
    expect(variables).toEqual({ groupId: null });
    await user.click(screen.getByLabelText('Ryhmä'));
    await user.click(await screen.findByRole('option', { name: 'TVT25' }));
    expect(variables).toEqual({ groupId: '6' });

    await user.type(screen.getByLabelText('Haku'), 'ville');
    expect(screen.getAllByRole('button', { name: /: tekijät$/ }).map(t => t.getAttribute('aria-label'))).toEqual(['Ryhmäsivusto: tekijät']);
    await user.clear(screen.getByLabelText('Haku'));
    await user.click(screen.getByRole('switch', { name: 'Vain myöhässä olevat' }));
    expect(screen.getAllByRole('button', { name: /: tekijät$/ }).map(t => t.getAttribute('aria-label'))).toEqual(['Verkkosivu: tekijät']);
  });
});
