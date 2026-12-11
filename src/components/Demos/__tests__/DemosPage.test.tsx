// Näytöt: the students doing a näyttö, their deadlines, and moving one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));
const role = vi.hoisted(() => ({ canReview: true, userId: '7' }));
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => role }));

import DemosPage from '../DemosPage';
import { daysUntil, deadlineText, type Demo } from '../demos';

const demo = (overrides: Partial<Demo>): Demo => ({
  studentId: '1', firstName: 'Maija', lastName: 'Meikäläinen', groupName: 'TVT24', advisor: { id: '7', firstName: 'Olli', lastName: 'Opettaja' },
  projectId: '9', projectName: 'Ohjelmoinnin näyttö', duration: 15, units: [{ id: '3', name: 'Ohjelmointi' }],
  status: 'WORKING', startDate: '2026-11-20T08:00:00Z', deadline: '2026-12-15', returnedAt: null, reviewedAt: null, ...overrides,
});
const demos = [
  demo({}),
  demo({ studentId: '2', firstName: 'Matti', lastName: 'Myöhäinen', deadline: '2026-12-08', advisor: { id: '8', firstName: 'Toinen', lastName: 'Ohjaaja' } }),
  demo({ studentId: '3', firstName: 'Riikka', lastName: 'Palauttanut', status: 'RETURNED', deadline: '2026-12-01' }),
];
const save = vi.fn();
let variables: Record<string, unknown> | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  role.canReview = true;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-11T10:00:00'));
  vi.mocked(useQuery).mockImplementation(((_: unknown, options: { variables?: Record<string, unknown> }) => {
    variables = options?.variables;
    return { loading: false, data: { demos: { success: true, message: null, demos } } };
  }) as unknown as typeof useQuery);
  vi.mocked(useMutation).mockImplementation((() => [save, { loading: false }]) as unknown as typeof useMutation);
  save.mockResolvedValue({ data: { setDemoDeadline: { success: true, message: null, demo: null } } });
});

afterEach(() => {
  vi.useRealTimers();
});

const show = () => render(<MemoryRouter><DemosPage /></MemoryRouter>);
const rows = () => screen.getAllByRole('row').slice(1);

describe('DemosPage', () => {
  it('lists the näytöt with the start, the deadline and how far it is', () => {
    show();
    expect(screen.getByText('3 näyttöä')).toBeInTheDocument();
    expect(screen.getByText('· 1 myöhässä')).toBeInTheDocument();
    const [first, late, returned] = rows();
    expect(first).toHaveTextContent('Maija MeikäläinenTVT24');
    expect(first).toHaveTextContent('Ohjelmoinnin näyttöOhjelmointi');
    expect(first).toHaveTextContent('20.11.2026');
    expect(first).toHaveTextContent('15.12.20264 pv');
    expect(first).toHaveTextContent('Työn alla');
    expect(first).toHaveTextContent('Olli Opettaja');
    expect(late).toHaveTextContent('8.12.20263 pv myöhässä');
    // Returned: waiting for the review, so no countdown.
    expect(returned).toHaveTextContent('1.12.2026Odottaa arviointia');
  });

  it('shows only the teacher\'s own advisees, and the accepted ones when asked', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('switch', { name: 'Vain omat ohjattavat' }));
    expect(rows().map(r => within(r).getAllByRole('link')[0].textContent)).toEqual(['Maija Meikäläinen', 'Riikka Palauttanut']);
    expect(variables).toEqual({ done: false });
    await user.click(screen.getByRole('switch', { name: 'Myös hyväksytyt' }));
    expect(variables).toEqual({ done: true });
  });

  it('a teacher moves the deadline', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Siirrä deadlinea: Maija Meikäläinen' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Deadline'), { target: { value: '2027-01-15' } });
    await user.click(within(dialog).getByRole('button', { name: 'Tallenna' }));
    expect(save).toHaveBeenCalledWith({ variables: { studentId: '1', projectId: '9', deadline: '2027-01-15' } });
    expect(addAlert).toHaveBeenCalledWith('Näytön deadline on nyt 15.1.2027 (Maija Meikäläinen).', 'success');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a counselor sees the list but cannot move deadlines', () => {
    role.canReview = false;
    show();
    expect(rows()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Siirrä deadlinea/ })).not.toBeInTheDocument();
  });

  it('tells the days in words', () => {
    expect(daysUntil('2026-12-20', '2026-12-11')).toBe(9);
    expect(daysUntil('2027-04-01', '2027-03-20')).toBe(12);
    expect([deadlineText(-2), deadlineText(0), deadlineText(1), deadlineText(5)]).toEqual(['2 pv myöhässä', 'tänään', 'huomenna', '5 pv']);
  });
});
