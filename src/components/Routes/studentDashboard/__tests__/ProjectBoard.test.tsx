// The progress of a qualification unit on the project board, a done unit in "Valmiit", and
// the columns' descriptions in tooltips.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DragDropContext } from '@hello-pangea/dnd';
import ProjectBoard from '../ProjectBoard';
import { unitProgress } from '@/lib/unit-progress';
import type { StudentUnit } from '../StudentInactiveProjectList';
import type { StudentProject } from '../../../../types';

vi.mock('@/components/Teams/TeamMembers', () => ({ default: () => null }));

const project = (id: string, name: string) => ({ id, name, type: 'NORMAL', duration: 1 }) as never;
const assigned = (id: string, name: string, projectStatus: string) => ({
  projectId: id, projectStatus, startDate: '2026-12-01T08:00:00Z', deadlineDate: null, teacherComment: null, returnedAt: null, reviewedAt: null,
  parentProject: { id, name, type: 'NORMAL', duration: 1 }, worktimeEntries: [],
}) as unknown as StudentProject;

const units: StudentUnit[] = [
  {
    id: 1, name: 'Tieto- ja viestintätekniikan perustehtävät',
    parts: [
      { id: 10, name: 'TVP 0', projects: [project('100', 'Kokoaminen'), project('101', 'Asennus')] },
      // The same project in two themes counts once.
      { id: 11, name: 'TVP 1', projects: [project('101', 'Asennus'), project('102', 'Verkko'), project('103', 'Raportti')] },
    ] as never,
  },
  { id: 2, name: 'Ohjelmointi', parts: [{ id: 20, name: 'OHJ1', projects: [project('200', 'Laskin'), project('201', 'Muistipeli')] }] as never },
  { id: 3, name: 'Tyhjä tutkinnon osa', parts: [] },
];

const projects = [
  assigned('100', 'Kokoaminen', 'ACCEPTED'),
  assigned('101', 'Asennus', 'RETURNED'),
  assigned('200', 'Laskin', 'ACCEPTED'),
  assigned('201', 'Muistipeli', 'ACCEPTED'),
];

const renderBoard = (assignedProjects = projects, boardUnits = units) => render(
  <MemoryRouter>
    <DragDropContext onDragEnd={vi.fn()}>
      <ProjectBoard units={boardUnits} assignedProjects={assignedProjects} onOpenAvailable={vi.fn()} onOpenAssigned={vi.fn()} />
    </DragDropContext>
  </MemoryRouter>,
);

beforeEach(() => sessionStorage.clear());

describe('unitProgress', () => {
  it('counts the accepted share of the unit\'s projects', () => {
    expect(unitProgress(units[0], projects)).toEqual({ accepted: 1, total: 4, percent: 25, done: false });
    expect(unitProgress(units[1], projects)).toEqual({ accepted: 2, total: 2, percent: 100, done: true });
    expect(unitProgress(units[2], projects)).toEqual({ accepted: 0, total: 0, percent: 0, done: false });
    // Rounded down: 2 of 3 is 66 %, and only all accepted is 100 %.
    const three = { id: 9, name: 'x', parts: [{ id: 90, name: 'y', projects: [project('1', 'a'), project('2', 'b'), project('3', 'c')] }] } as StudentUnit;
    expect(unitProgress(three, [assigned('1', 'a', 'ACCEPTED'), assigned('2', 'b', 'ACCEPTED'), assigned('3', 'c', 'WORKING')]).percent).toBe(66);
  });
});

describe('ProjectBoard', () => {
  it('shows a unit\'s progress on its card, and moves a done unit to "Valmiit"', () => {
    renderBoard();
    const available = screen.getByRole('region', { name: 'Projektit' });
    const bar = within(available).getByRole('progressbar', { name: 'Tieto- ja viestintätekniikan perustehtävät: edistyminen' });
    expect(bar).toHaveAttribute('aria-valuenow', '25');
    expect(within(available).getByRole('button', { name: /Tieto- ja viestintätekniikan/ })).toHaveTextContent('1/4 projektia hyväksytty25 %');
    // A unit without projects has no bar.
    expect(within(available).getByRole('button', { name: /Tyhjä tutkinnon osa/ })).toBeInTheDocument();
    expect(within(available).getAllByRole('progressbar')).toHaveLength(1);
    expect(within(available).queryByRole('button', { name: /Ohjelmointi/ })).not.toBeInTheDocument();

    const done = within(screen.getByRole('region', { name: 'Valmiit' })).getByRole('list', { name: 'Valmiit tutkinnon osat' });
    expect(within(done).getByText('Ohjelmointi')).toBeInTheDocument();
    expect(within(done).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    // The accepted projects stay in the column as before.
    expect(within(screen.getByRole('region', { name: 'Valmiit' })).getByText('Laskin')).toBeInTheDocument();
  });

  it('tells when all units are done', () => {
    const allAccepted = [...projects, ...['101', '102', '103'].map(id => assigned(id, id, 'ACCEPTED'))].filter(p => p.projectStatus === 'ACCEPTED');
    renderBoard(allAccepted, units.slice(0, 2));
    const available = screen.getByRole('region', { name: 'Projektit' });
    expect(within(available).getByText('Kaikkien tutkinnon osien projektit on tehty.')).toBeInTheDocument();
    expect(within(available).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual(['Ohje: Projektit']);
    expect(within(screen.getByRole('list', { name: 'Valmiit tutkinnon osat' })).getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('BoardColumn', () => {
  it('shows a column\'s description in a tooltip of its info button', async () => {
    renderBoard();
    const user = userEvent.setup();
    const help = screen.getByRole('button', { name: 'Ohje: Työn alla' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.click(help);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Kesken olevat ja korjattavaksi palautetut.');
  });
});
