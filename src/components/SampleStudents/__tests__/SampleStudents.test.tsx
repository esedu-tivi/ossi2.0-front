// Mallioppilaat: staff open a sample student's view in a new tab of its own; an admin resets one.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));
let role = { isAdmin: false };
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => role }));

import SampleStudentsPage from '../SampleStudentsPage';
import OpenSampleStudent from '../OpenSampleStudent';
import SampleStudentBanner from '../SampleStudentBanner';
import { SAMPLE_KEY, sampleSession } from '../session';

const coder = {
  id: '7', firstName: 'Malli', lastName: 'Ohjelmistokehittäjä', titleName: 'Ohjelmistokehittäjä', groupName: 'Mallioppilaat',
  unitCount: 9, projectCount: 2, returnedCount: 1, acceptedCount: 0,
};
const mutate = vi.fn();

beforeEach(() => {
  role = { isAdmin: false };
  mutate.mockReset();
  addAlert.mockReset();
  sessionStorage.clear();
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
  vi.mocked(useQuery).mockReturnValue({ loading: false, data: { sampleStudents: { success: true, message: null, students: [coder] } } } as never);
});

describe('SampleStudentsPage', () => {
  it('lists the sample students and opens one; a teacher cannot reset', async () => {
    const open = vi.fn();
    const user = userEvent.setup();
    render(<SampleStudentsPage open={open} />);
    expect(screen.getByText('Malli Ohjelmistokehittäjä')).toBeInTheDocument();
    expect(screen.getByText('1 palautettu arvioitavaksi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Palauta alkutilaan/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Avaa opiskelijan näkymä/ }));
    expect(open).toHaveBeenCalledWith(coder);
  });

  it('an admin resets one after confirming', async () => {
    role = { isAdmin: true };
    mutate.mockResolvedValue({ data: { resetSampleStudent: { success: true, message: null } } });
    const user = userEvent.setup();
    render(<SampleStudentsPage open={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Palauta alkutilaan: Malli Ohjelmistokehittäjä' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Palauta alkutilaan' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { id: '7' } });
    await waitFor(() => expect(addAlert).toHaveBeenCalledWith('Malli Ohjelmistokehittäjä palautettu alkutilaan.', 'success'));
  });
});

describe('OpenSampleStudent', () => {
  const show = (go: () => void) => render(
    <MemoryRouter initialEntries={['/sample-students/7/open']}>
      <Routes><Route path="/sample-students/:id/open" element={<OpenSampleStudent go={go} />} /></Routes>
    </MemoryRouter>,
  );

  it('makes the tab the sample student’s and goes to the student view', async () => {
    sessionStorage.setItem('mutatedToken', 'teacher-token');
    sessionStorage.setItem('ossi.afterLogin', '/launch/x');
    mutate.mockResolvedValue({ data: { openSampleStudent: {
      success: true, message: null, token: 'student-token', email: 'malli.ohjelmistokehittaja@mallioppilas.invalid', firstName: 'Malli', lastName: 'Ohjelmistokehittäjä',
    } } });
    const go = vi.fn();
    show(go);
    await waitFor(() => expect(go).toHaveBeenCalledTimes(1));
    expect(mutate).toHaveBeenCalledWith({ variables: { id: '7' } });
    expect(sessionStorage.getItem('mutatedToken')).toBe('student-token');
    expect(sessionStorage.getItem('ossi.email')).toBe('malli.ohjelmistokehittaja@mallioppilas.invalid');
    expect(JSON.parse(sessionStorage.getItem('ossi.role')!)).toBe('student');
    expect(sessionStorage.getItem('ossi.afterLogin')).toBeNull();
    expect(sampleSession()).toEqual({ firstName: 'Malli', lastName: 'Ohjelmistokehittäjä' });
  });

  it('tells why it cannot open, and keeps the staff member’s login', async () => {
    sessionStorage.setItem('mutatedToken', 'teacher-token');
    mutate.mockResolvedValue({ data: { openSampleStudent: { success: false, message: 'Mallioppilasta ei löytynyt.', token: null, email: null, firstName: null, lastName: null } } });
    const go = vi.fn();
    show(go);
    expect(await screen.findByRole('alert')).toHaveTextContent('Mallioppilasta ei löytynyt.');
    expect(go).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('mutatedToken')).toBe('teacher-token');
  });
});

describe('SampleStudentBanner', () => {
  it('shows only in a sample student’s tab', () => {
    const { rerender } = render(<SampleStudentBanner />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    sessionStorage.setItem(SAMPLE_KEY, JSON.stringify({ firstName: 'Malli', lastName: 'IT-tukihenkilö' }));
    rerender(<SampleStudentBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('Mallioppilaan näkymä: Malli IT-tukihenkilö.');
  });
});
