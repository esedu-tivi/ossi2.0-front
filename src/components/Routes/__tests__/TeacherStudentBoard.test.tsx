// The student's board on the teacher's student page (the "Seinä" tab).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useQuery } from '@apollo/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});
const role = { canReview: false };
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => role }));
vi.mock('@/components/CompletedProjects/MarkProjectsDoneDialog', () => ({
  default: ({ open, units }: { open: boolean; units: unknown[] }) => open ? <p>Kuittausdialogi {units.length}</p> : null,
}));
vi.mock('@/components/Quiz/QuizAttempts', () => ({
  default: ({ projectId, studentId }: { projectId: string; studentId: string }) => <p>Yritykset {projectId} / {studentId}</p>,
}));

import TeacherStudentBoard from '../TeacherStudentBoard';

const assigned = (id: string, name: string, projectStatus: string, type = 'NORMAL') => ({
  projectId: id, projectStatus, startDate: '2026-12-01T08:00:00Z', deadlineDate: null, teacherComment: null, returnedAt: null, reviewedAt: null,
  parentProject: { id, name, type, duration: 2 }, worktimeEntries: [],
});

const board = {
  student: {
    success: true,
    student: {
      id: '42', firstName: 'Tessi', lastName: 'Testaaja',
      assignedProjects: [
        assigned('100', 'Tietokoneen kokoaminen', 'WORKING'),
        assigned('101', 'Käyttöjärjestelmä', 'REJECTED'),
        assigned('102', 'Pikatesti laitteista', 'ACCEPTED', 'QUICK_TEST'),
        assigned('103', 'Verkkoraportti', 'RETURNED'),
      ],
      assignedQualificationUnits: [{
        id: 1, name: 'Tieto- ja viestintätekniikan perustehtävät',
        parts: [{
          id: 10, name: 'TVP 0 V2.0',
          projects: [
            { id: '100', name: 'Tietokoneen kokoaminen', type: 'NORMAL', duration: 2 },
            { id: '104', name: 'Tulostimen asennus', type: 'NORMAL', duration: 1 },
            { id: '105', name: 'Loppukoe', type: 'TEST', duration: 1, testAccess: { open: false, reason: null } },
          ],
        }],
      }],
    },
  },
};

const openTheme = () => within(screen.getByRole('region', { name: 'Projektit' })).getByRole('button', { name: /TVP 0 V2.0/ });

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

const renderBoard = () => render(
  <MemoryRouter initialEntries={['/teacherdashboard/students/42']}>
    <Routes>
      <Route path="/teacherdashboard/students/:studentId" element={<TeacherStudentBoard studentId="42" />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  sessionStorage.clear();
  role.canReview = false;
  vi.mocked(useQuery).mockImplementation(((query: { definitions: { name?: { value: string } }[] }) => {
    const name = query.definitions[0]?.name?.value;
    if (name === 'StudentBoard') return { data: board, loading: false };
    return { data: undefined, loading: false };
  }) as never);
});

describe('TeacherStudentBoard', () => {
  it('shows the student\'s projects in the columns of their board', () => {
    renderBoard();
    const column = (name: string) => screen.getByRole('region', { name });
    expect(within(column('Työn alla')).getAllByRole('button').filter(b => !b.getAttribute('aria-label')?.startsWith('Ohje:')).map(b => b.textContent)).toEqual([
      expect.stringContaining('Käyttöjärjestelmä'),
      expect.stringContaining('Tietokoneen kokoaminen'),
    ]);
    expect(within(column('Palautetut')).getByText('Verkkoraportti')).toBeInTheDocument();
    expect(within(column('Valmiit')).getByText('Pikatesti laitteista')).toBeInTheDocument();
    // The only unit is open; the projects not started yet are counted.
    expect(within(column('Projektit')).getByRole('button', { name: /Tieto- ja viestintätekniikan/ })).toHaveTextContent('1 teema · 2 projektia aloitettavissa');
  });

  it('shows a theme\'s projects not started, with a locked test', async () => {
    renderBoard();
    await userEvent.setup().click(openTheme());
    expect(screen.getByText('Tulostimen asennus')).toBeInTheDocument();
    expect(screen.getByLabelText('Lukittu')).toBeInTheDocument();
    expect(screen.queryAllByText('Tietokoneen kokoaminen')).toHaveLength(1);
  });

  it('opens a started project for review and a project not started yet', async () => {
    const user = userEvent.setup();
    const { unmount } = renderBoard();
    await user.click(within(screen.getByRole('region', { name: 'Työn alla' })).getByRole('button', { name: /Tietokoneen kokoaminen/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/review/42/100');
    unmount();

    renderBoard();
    await user.click(openTheme());
    await user.click(screen.getByRole('button', { name: /Tulostimen asennus/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/teacherprojects/104');
  });

  it('opens the attempts of a quick test', async () => {
    renderBoard();
    await userEvent.setup().click(screen.getByRole('button', { name: /Pikatesti laitteista/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Yritykset 102 / 42')).toBeInTheDocument();
  });

  it('does not offer marking projects done to a counselor', () => {
    renderBoard();
    expect(screen.queryByRole('button', { name: /Kuittaa aiemmin tehtyjä/ })).not.toBeInTheDocument();
  });

  it('opens the marking for a reviewing teacher', async () => {
    role.canReview = true;
    renderBoard();
    await userEvent.click(screen.getByRole('button', { name: /Kuittaa aiemmin tehtyjä/ }));
    expect(screen.getByText('Kuittausdialogi 1')).toBeInTheDocument();
  });
});
