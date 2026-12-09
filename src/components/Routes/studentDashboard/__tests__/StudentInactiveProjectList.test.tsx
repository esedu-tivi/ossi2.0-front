// The "Projektit" column: units as cards, one unit and one theme open at a time.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DragDropContext } from '@hello-pangea/dnd';
import StudentInactiveProjectList, { type StudentUnit } from '../StudentInactiveProjectList';

const project = (id: number, name: string) => ({ id, name, type: 'NORMAL', duration: 2 }) as never;
const units: StudentUnit[] = [
  {
    id: 1, name: 'Tieto- ja viestintätekniikan perustehtävät',
    parts: [
      { id: 10, name: 'TVP 0 V2.0', projects: [project(100, 'Tietokoneen kokoaminen'), project(101, 'Käyttöjärjestelmä')] },
      { id: 11, name: 'TVP 1 V2.0', projects: [project(110, 'Verkon perusteet')] },
    ] as never,
  },
  {
    id: 2, name: 'Ohjelmointi',
    parts: [{ id: 20, name: 'OHJ1: Ohjelmoinnin perusteet Pythonilla', projects: [project(200, 'Laskin'), project(201, 'Muistipeli')] }] as never,
  },
];

const renderColumn = (props: { units?: StudentUnit[]; started?: number[] } = {}) => render(
  <MemoryRouter>
    <DragDropContext onDragEnd={vi.fn()}>
      <StudentInactiveProjectList
        title="Projektit"
        units={props.units ?? units}
        projects={(props.started ?? []).map(projectId => ({ projectId }))}
        openEditProject={vi.fn()}
      />
    </DragDropContext>
  </MemoryRouter>,
);

beforeEach(() => sessionStorage.clear());

describe('StudentInactiveProjectList', () => {
  it('shows the units as closed cards with what can be started', () => {
    renderColumn({ started: [200] });
    const programming = screen.getByRole('button', { name: /Ohjelmointi/ });
    expect(programming).toHaveAttribute('aria-expanded', 'false');
    expect(programming).toHaveTextContent('1 teema · 1 projekti aloitettavissa');
    expect(screen.getByRole('button', { name: /Tieto- ja viestintätekniikan/ })).toHaveTextContent('2 teemaa · 3 projektia aloitettavissa');
    expect(screen.queryByText('TVP 0 V2.0')).not.toBeInTheDocument();
  });

  it('opens one unit and one theme at a time', async () => {
    renderColumn();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Tieto- ja viestintätekniikan/ }));
    expect(screen.getByText('TVP 0 V2.0')).toBeInTheDocument();
    expect(screen.queryByText('OHJ1: Ohjelmoinnin perusteet Pythonilla')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /TVP 0 V2.0/ }));
    expect(screen.getByText('Tietokoneen kokoaminen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /TVP 1 V2.0/ }));
    expect(screen.queryByText('Tietokoneen kokoaminen')).not.toBeInTheDocument();
    expect(screen.getByText('Verkon perusteet')).toBeInTheDocument();

    // Another unit closes the first one and its theme.
    await user.click(screen.getByRole('button', { name: /Ohjelmointi/ }));
    expect(screen.queryByText('TVP 1 V2.0')).not.toBeInTheDocument();
    expect(screen.getByText('OHJ1: Ohjelmoinnin perusteet Pythonilla')).toBeInTheDocument();
    expect(screen.queryByText('Laskin')).not.toBeInTheDocument();
  });

  it('hides started projects from the theme', async () => {
    renderColumn({ started: [200] });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Ohjelmointi/ }));
    await user.click(screen.getByRole('button', { name: /OHJ1/ }));
    expect(screen.queryByText('Laskin')).not.toBeInTheDocument();
    expect(screen.getByText('Muistipeli')).toBeInTheDocument();
  });

  it('remembers the open unit and theme in the browser tab', async () => {
    const { unmount } = renderColumn();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Ohjelmointi/ }));
    await user.click(screen.getByRole('button', { name: /OHJ1/ }));
    unmount();

    renderColumn();
    expect(screen.getByRole('button', { name: /Ohjelmointi/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Laskin')).toBeInTheDocument();
  });

  it('opens the only unit at once', () => {
    renderColumn({ units: [units[1]] });
    const unit = screen.getByRole('button', { name: /Ohjelmointi/ });
    expect(unit).toHaveAttribute('aria-expanded', 'true');
    expect(within(unit.parentElement!).getByText('OHJ1: Ohjelmoinnin perusteet Pythonilla')).toBeInTheDocument();
  });

  it('tells when no units have been chosen', () => {
    renderColumn({ units: [] });
    expect(screen.getByText('Sinulle ei ole vielä valittu tutkinnon osia.')).toBeInTheDocument();
  });
});
