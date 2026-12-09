// A teacher's page of a student's internship: details, actions and the diary with comments.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));
const confirmResult = { value: true };
vi.mock('@/hooks/useConfirmDialog', () => ({
  useConfirmDialog: () => ({ confirm: vi.fn(async () => confirmResult.value), ConfirmDialog: () => null }),
}));
const sendLink = vi.fn();
vi.mock('@/hooks/useJobSupervisorAccess', () => ({ useJobSupervisorAccess: () => ({ sendLink, revoke: vi.fn() }) }));
const role = { canReview: true };
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => ({ canReview: role.canReview, userId: '2' }) }));
vi.mock('@/components/common/plate-editor', () => ({
  default: ({ label, value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) => (
    <label>{label}<textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} /></label>
  ),
}));
vi.mock('@/components/InternshipForm', () => ({ default: () => <p>Lomake</p> }));

import TeacherInternship from '../TeacherInternship';

type Doc = { definitions: { name?: { value: string } }[] };
const opName = (document: unknown) => (document as Doc).definitions[0].name?.value ?? '';

const internship = {
  id: '6', info: '<p>Ohjelmistokehitys</p>', startDate: '2026-12-01T00:00:00Z', endDate: '2026-12-31T00:00:00Z',
  teacher: { id: '2', firstName: 'Outi', lastName: 'Opettaja' },
  qualificationUnit: { id: '100', name: 'Ohjelmointi' },
  workplace: { id: '10', name: 'Yritys Oy', jobSupervisor: { id: '77', firstName: 'Matti', lastName: 'Ohjaaja', email: 'matti@yritys.fi', phoneNumber: '0401234567' } },
};
const comment = (id: string, authorId: string, authorRole: 'TEACHER' | 'JOB_SUPERVISOR', content: string) => ({
  id, content, createdAt: '2026-12-08T15:00:00Z', updatedAt: '2026-12-08T15:00:00Z',
  author: { id: authorId, firstName: authorRole === 'TEACHER' ? 'Outi' : 'Matti', lastName: authorRole === 'TEACHER' ? 'Opettaja' : 'Ohjaaja', role: authorRole },
});
const workday = {
  id: '24', startDate: '2026-12-08T06:00:00Z', endDate: '2026-12-08T14:00:00Z', description: '<p>Koodasin.</p>', durationMinutes: 480,
  reviewStatus: null, comments: [comment('1', '2', 'TEACHER', '<p>Opettajan</p>'), comment('2', '77', 'JOB_SUPERVISOR', '<p>Ohjaajan</p>')],
};

const mutations: Record<string, ReturnType<typeof vi.fn>> = {};

function Where() {
  return <p data-testid="where">{useLocation().pathname}{useLocation().search}</p>;
}

const renderPage = () => render(
  <MemoryRouter initialEntries={['/teacherdashboard/students/26/internships/6']}>
    <Routes>
      <Route path="/teacherdashboard/students/:studentId/internships/:internshipId" element={<TeacherInternship />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  addAlert.mockReset();
  sendLink.mockReset();
  confirmResult.value = true;
  role.canReview = true;
  for (const key of Object.keys(mutations)) delete mutations[key];
  vi.mocked(useQuery).mockImplementation(((document: unknown) => ({
    loading: false,
    data: {
      Student: { student: { student: { id: '26', firstName: 'Olli', lastName: 'Opiskelija' } } },
      Internships: { internships: { internships: [internship] } },
      WorktimeEntries: { worktimeEntries: { success: true, entries: [workday] } },
    }[opName(document)],
  })) as never);
  vi.mocked(useMutation).mockImplementation(((document: unknown) => [mutations[opName(document)] ?? vi.fn(), { loading: false }]) as never);
});

describe('TeacherInternship', () => {
  it('shows the internship\'s details with links, and the diary', () => {
    renderPage();
    expect(screen.getByText('Harjoittelujakso: Yritys Oy')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yritys Oy' })).toHaveAttribute('href', '/workplaces/10');
    expect(screen.getByRole('link', { name: 'Matti Ohjaaja' })).toHaveAttribute('href', '/jobsupervisors/77');
    expect(screen.getByRole('link', { name: 'matti@yritys.fi' })).toHaveAttribute('href', 'mailto:matti@yritys.fi');
    expect(screen.getByText('Ohjelmistokehitys')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Harjoittelujaksot/ })).toHaveAttribute('href', '/teacherdashboard/students/26?tab=internships');

    const comments = screen.getByRole('list', { name: 'Kommentit' });
    expect(within(comments).getByText('opettaja')).toBeInTheDocument();
    expect(within(comments).getByText('työpaikkaohjaaja')).toBeInTheDocument();
  });

  it('sends the login link to the job supervisor', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Lähetä kirjautumislinkki ohjaajalle/ }));
    expect(sendLink).toHaveBeenCalledWith(internship.workplace.jobSupervisor);
  });

  it('a teacher comments on a workday', async () => {
    mutations.CreateTeacherDiaryComment = vi.fn().mockResolvedValue({ data: { createTeacherDiaryComment: { status: 200, success: true } } });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Kommentoi' }));
    await user.type(screen.getByLabelText('Kommentti'), '<p>Hyvä!</p>');
    await user.click(screen.getByRole('button', { name: 'Lähetä kommentti' }));
    await waitFor(() => expect(mutations.CreateTeacherDiaryComment).toHaveBeenCalledWith({ variables: { internshipId: '6', entryId: '24', content: '<p>Hyvä!</p>' } }));
    await waitFor(() => expect(screen.queryByLabelText('Kommentti')).not.toBeInTheDocument());
  });

  it('changes and removes only their own comment', async () => {
    mutations.DeleteTeacherDiaryComment = vi.fn().mockResolvedValue({ data: { deleteTeacherDiaryComment: { status: 200, success: true } } });
    renderPage();
    expect(screen.getAllByRole('button', { name: 'Muokkaa kommenttia' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Poista kommentti' }));
    await waitFor(() => expect(mutations.DeleteTeacherDiaryComment).toHaveBeenCalledWith({ variables: { id: '1' } }));
  });

  it('removes the internship and returns to the list', async () => {
    mutations.DeleteInternship = vi.fn().mockResolvedValue({ data: {} });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /^Poista$/ }));
    await waitFor(() => expect(mutations.DeleteInternship).toHaveBeenCalled());
    expect(mutations.DeleteInternship.mock.calls[0][0].variables).toEqual({ internshipId: '6' });
    expect(await screen.findByTestId('where')).toHaveTextContent('/teacherdashboard/students/26?tab=internships');
  });

  it('a counselor only reads', () => {
    role.canReview = false;
    renderPage();
    for (const name of [/Muokkaa/, /^Poista$/, /Lähetä kirjautumislinkki/, 'Kommentoi', 'Muokkaa kommenttia']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.getByText('Koodasin.')).toBeInTheDocument();
  });
});
