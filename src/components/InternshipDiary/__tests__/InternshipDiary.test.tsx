// The internship diary (työpäiväkirja): the student's workdays, the shared list, and the job
// supervisor's internships and comments.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
// The editor as a plain text area.
vi.mock('@/components/common/plate-editor', () => ({
  default: ({ label, value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) => (
    <label>{label}<textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} /></label>
  ),
}));

import DiaryWorkdays, { DiarySummary } from '../DiaryWorkdays';
import WorktimeCard from '@/components/Routes/studentDashboard/WorktimeCard';
import StudentInternshipDiary from '@/components/Routes/studentDashboard/StudentInternshipDiary';
import SupervisorHome from '@/components/JobSupervisorAccess/SupervisorHome';
import SupervisorInternship from '@/components/JobSupervisorAccess/SupervisorInternship';
import SupervisorCompetences from '@/components/JobSupervisorAccess/SupervisorCompetences';
import { saveSupervisorSession } from '@/components/JobSupervisorAccess/supervisor-session';
import { richTextPreview } from '@/lib/rich-text';
import { entryTargetName, internshipReminderText, worktimeSummary } from '@/lib/worktime';

type Doc = { definitions: { name?: { value: string } }[] };
const opName = (document: unknown) => (document as Doc).definitions[0].name?.value ?? '';

/** useQuery answers by the operation's name. */
function answerQueries(answers: Record<string, unknown>) {
  vi.mocked(useQuery).mockImplementation(((document: unknown, options?: { skip?: boolean }) =>
    options?.skip ? { loading: false } : { loading: false, data: answers[opName(document)] }) as never);
}
/** useMutation gives the function of the operation's name. */
function answerMutations(mutations: Record<string, ReturnType<typeof vi.fn>>) {
  vi.mocked(useMutation).mockImplementation(((document: unknown) => [mutations[opName(document)] ?? vi.fn(), { loading: false }]) as never);
}

const comment = (id: string, authorId: string, content = '<p>Hienoa työtä!</p>') => ({
  id, content, createdAt: '2026-12-07T15:00:00Z', updatedAt: '2026-12-07T15:00:00Z',
  author: { id: authorId, firstName: 'Maija', lastName: 'Ohjaaja' },
});
const workday = (id: string, comments: ReturnType<typeof comment>[] = []) => ({
  id, startDate: '2026-12-07T06:00:00Z', endDate: '2026-12-07T14:00:00Z',
  description: '<p>Asensin <strong>palvelimen</strong>.</p>', durationMinutes: 480, comments,
});

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname}</p>;
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(useQuery).mockReset();
  vi.mocked(useMutation).mockReset();
  addAlert.mockReset();
  confirmResult.value = true;
});

describe('helpers', () => {
  it('turns diary HTML into one line of text', () => {
    expect(richTextPreview('<p>Eka</p><p>Toka <b>rivi</b></p>')).toBe('Eka Toka rivi');
    expect(richTextPreview('Pelkkä teksti\nrivi')).toBe('Pelkkä teksti rivi');
    expect(richTextPreview(null)).toBe('');
  });

  it('names and sums internship workdays apart from general study time', () => {
    const internship = { id: '5', workplaceName: 'Yritys Oy' };
    expect(entryTargetName({ project: null, internship })).toBe('Harjoittelu: Yritys Oy');
    expect(entryTargetName({ project: null, internship: null })).toBe('Yleinen opiskelu');
    const summary = worktimeSummary([
      { durationMinutes: 60, project: null, internship },
      { durationMinutes: 30, project: null, internship: null },
    ]);
    expect(summary).toEqual([
      { key: 'internship:5', name: 'Harjoittelu: Yritys Oy', minutes: 60 },
      { key: 'general', name: 'Yleinen opiskelu', minutes: 30 },
    ]);
  });
});

describe('DiaryWorkdays', () => {
  it('shows the workdays with their diary text and comments', () => {
    render(<MemoryRouter><DiaryWorkdays workdays={[workday('1', [comment('9', '5')])]} /></MemoryRouter>);
    expect(screen.getByText('palvelimen').tagName).toBe('STRONG');
    expect(screen.getByText('8 h')).toBeInTheDocument();
    const comments = screen.getByRole('list', { name: 'Kommentit' });
    expect(within(comments).getByText(/Maija Ohjaaja/)).toBeInTheDocument();
    expect(within(comments).getByText('Hienoa työtä!')).toBeInTheDocument();
  });

  it('shows the job supervisor\'s decision on each workday and the totals', () => {
    const approved = { ...workday('1'), reviewStatus: 'APPROVED' as const, reviewedAt: '2026-12-08T10:00:00Z', reviewedBy: { id: '7', firstName: 'Maija', lastName: 'Ohjaaja' } };
    const rejected = { ...workday('2'), reviewStatus: 'REJECTED' as const };
    const waiting = workday('3');
    render(<MemoryRouter><DiarySummary workdays={[approved, rejected, waiting]} /><DiaryWorkdays workdays={[approved, rejected, waiting]} /></MemoryRouter>);
    const [first, second, third] = within(screen.getByRole('list', { name: 'Työpäivät' })).getAllByRole('listitem').filter(item => item.parentElement?.tagName === 'OL');
    expect(first).toHaveTextContent('Hyväksytty(Maija Ohjaaja 8.12.2026)');
    expect(second).toHaveTextContent('Hylätty');
    expect(third).toHaveTextContent('Odottaa hyväksyntää');
    expect(screen.getByText(/Hyväksytty/, { selector: 'p' })).toHaveTextContent('Hyväksytty 1 · Odottaa 1 · Hylätty 1');
  });

  it('tells when there are no workdays', () => {
    render(<DiaryWorkdays workdays={[]} emptyText="Ei vielä työpäiviä." />);
    expect(screen.getByText('Ei vielä työpäiviä.')).toBeInTheDocument();
  });
});

describe('StudentInternshipDiary', () => {
  const internship = {
    id: '5', info: null, startDate: '2026-11-01T00:00:00Z', endDate: '2027-01-31T00:00:00Z',
    teacher: null, qualificationUnit: { id: '1', name: 'Ohjelmointi' },
    workplace: { id: '3', name: 'Yritys Oy', jobSupervisor: { id: '7', firstName: 'Maija', lastName: 'Ohjaaja', email: null, phoneNumber: null } },
  };
  const renderDiary = () => render(
    <MemoryRouter initialEntries={['/studentdashboard/internships/5']}>
      <Routes><Route path="/studentdashboard/internships/:id" element={<StudentInternshipDiary />} /></Routes>
    </MemoryRouter>,
  );

  beforeEach(() => answerQueries({
    MyInternships: { myInternships: { success: true, internships: [internship] } },
    MyStudentId: { me: { user: { id: '42' } } },
    WorktimeEntries: { worktimeEntries: { success: true, entries: [workday('1', [comment('9', '7')])] } },
  }));

  it('writes a workday of the internship', async () => {
    const create = vi.fn().mockResolvedValue({ data: { createWorktimeEntry: { success: true } } });
    answerMutations({ CreateWorktimeEntry: create });
    renderDiary();
    const user = userEvent.setup();

    expect(screen.getByRole('heading', { name: 'Työpäiväkirja: Yritys Oy' })).toBeInTheDocument();
    expect(screen.getByText('Hienoa työtä!')).toBeInTheDocument();

    // jsdom does not type into a date input: the value is set as a browser would.
    fireEvent.change(screen.getByLabelText('Päivä'), { target: { value: '2026-12-08' } });
    await user.type(screen.getByLabelText('Aloitus'), '08:00');
    await user.type(screen.getByLabelText('Lopetus'), '16:00');
    await user.type(screen.getByLabelText('Mitä teit työpäivän aikana'), '<p>Testasin</p>');
    await user.click(screen.getByRole('button', { name: 'Kirjaa työpäivä' }));

    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0].variables).toMatchObject({
      studentId: '42', internshipId: '5',
      entry: { startDate: new Date('2026-12-08T08:00').toISOString(), endDate: new Date('2026-12-08T16:00').toISOString(), description: '<p>Testasin</p>' },
    });
    expect(addAlert).toHaveBeenCalledWith('Työpäivä kirjattu.', 'success');
  });

  it('tells which days a workday can be written for', () => {
    answerMutations({});
    renderDiary();
    const hint = `Voit kirjata työpäiviä harjoittelujakson ajalta ${new Date(internship.startDate).toLocaleDateString('fi-FI')}–${new Date(internship.endDate).toLocaleDateString('fi-FI')}.`;
    expect(screen.getByLabelText('Päivä')).toHaveAccessibleDescription(hint);
  });

  it('asks for the times and the text before saving', async () => {
    const create = vi.fn();
    answerMutations({ CreateWorktimeEntry: create });
    renderDiary();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Aloitus'), '08:00');
    await user.type(screen.getByLabelText('Lopetus'), '16:00');
    await user.click(screen.getByRole('button', { name: 'Kirjaa työpäivä' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kirjoita, mitä teit työpäivän aikana.');
    expect(create).not.toHaveBeenCalled();
  });

  it('edits a workday', async () => {
    const update = vi.fn().mockResolvedValue({ data: { updateWorktimeEntry: { success: true } } });
    answerMutations({ UpdateWorktimeEntry: update });
    renderDiary();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Muokkaa työpäivää' }));
    expect(screen.getByLabelText('Mitä teit työpäivän aikana')).toHaveValue('<p>Asensin <strong>palvelimen</strong>.</p>');
    await user.click(screen.getByRole('button', { name: 'Tallenna muutokset' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][0].variables.id).toBe('1');
  });

  it('an approved workday cannot be changed or removed', () => {
    answerQueries({
      MyInternships: { myInternships: { success: true, internships: [internship] } },
      MyStudentId: { me: { user: { id: '42' } } },
      WorktimeEntries: { worktimeEntries: { success: true, entries: [{ ...workday('1'), reviewStatus: 'APPROVED' }, { ...workday('2'), reviewStatus: 'REJECTED' }] } },
    });
    answerMutations({});
    renderDiary();
    expect(screen.getAllByRole('button', { name: 'Muokkaa työpäivää' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Poista työpäivä' })).toHaveLength(1);
  });
});

describe('job supervisor', () => {
  const summary = {
    id: '5', startDate: '2026-11-01T00:00:00Z', endDate: '2027-01-31T00:00:00Z', info: null,
    student: { id: '42', firstName: 'Olli', lastName: 'Opiskelija' },
    teacher: { id: '2', firstName: 'Outi', lastName: 'Opettaja', email: 'outi@esedu.fi' },
    workplace: { id: '3', name: 'Yritys Oy' }, qualificationUnit: { id: '1', name: 'Ohjelmointi' },
    totalMinutes: 480, workdayCount: 1, unreviewedCount: 1, lastEntryAt: '2026-12-07T06:00:00Z',
  };
  const session = { jobSupervisorSession: { success: true, session: { id: '7', firstName: 'Maija', lastName: 'Ohjaaja', email: 'm@y.fi', expiresAt: '2026-12-15T10:00:00Z' } } };

  beforeEach(() => {
    saveSupervisorSession('jwt', new Date(Date.now() + 86_400_000).toISOString());
    answerMutations({});
  });

  it('lists the internships of their students', () => {
    answerQueries({ JobSupervisorSession: session, SupervisorInternships: { supervisorInternships: { success: true, internships: [summary] } } });
    render(<MemoryRouter><SupervisorHome /></MemoryRouter>);
    expect(screen.getByText('Olli Opiskelija')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Avaa työpäiväkirja/ })).toHaveAttribute('href', '/supervisor/internships/5');
  });

  const renderInternship = () => render(
    <MemoryRouter initialEntries={['/supervisor/internships/5']}>
      <Routes>
        <Route path="/supervisor/internships/:id" element={<SupervisorInternship />} />
        <Route path="/supervisor/login" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

  it('comments on a workday', async () => {
    answerQueries({
      JobSupervisorSession: session,
      SupervisorInternship: { supervisorInternship: { success: true, status: 200, internship: { ...summary, entries: [workday('1')] } } },
    });
    const create = vi.fn().mockResolvedValue({ data: { createDiaryComment: { success: true, status: 200 } } });
    answerMutations({ CreateDiaryComment: create });
    renderInternship();
    const user = userEvent.setup();

    expect(screen.getByText('Työpäiväkirja: Olli Opiskelija')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Kommentoi' }));
    await user.click(screen.getByRole('button', { name: 'Lähetä kommentti' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kirjoita kommentti.');

    await user.type(screen.getByLabelText('Kommentti'), '<p>Hyvä!</p>');
    await user.click(screen.getByRole('button', { name: 'Lähetä kommentti' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ variables: { internshipId: '5', entryId: '1', content: '<p>Hyvä!</p>' } }));
    await waitFor(() => expect(screen.queryByLabelText('Kommentti')).not.toBeInTheDocument());
  });

  it('shows how many workdays wait for approval', () => {
    answerQueries({ JobSupervisorSession: session, SupervisorInternships: { supervisorInternships: { success: true, internships: [{ ...summary, unreviewedCount: 2 }] } } });
    render(<MemoryRouter><SupervisorHome /></MemoryRouter>);
    expect(screen.getByText('2 odottaa hyväksyntää')).toBeInTheDocument();
  });

  const reviewed = (status: 'APPROVED' | 'REJECTED' | null) => ({ ...workday('1'), reviewStatus: status, reviewedAt: status && '2026-12-08T10:00:00Z', reviewedBy: status && { id: '7', firstName: 'Maija', lastName: 'Ohjaaja' } });
  const answerInternship = (entries: object[]) => answerQueries({
    JobSupervisorSession: session,
    SupervisorInternship: { supervisorInternship: { success: true, status: 200, internship: { ...summary, entries } } },
  });

  it('approves a workday, and can undo an approval', async () => {
    const review = vi.fn().mockResolvedValue({ data: { reviewWorkday: { success: true, status: 200 } } });
    answerMutations({ ReviewWorkday: review });
    answerInternship([reviewed(null)]);
    const { unmount } = renderInternship();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hyväksy' }));
    expect(review).toHaveBeenCalledWith({ variables: { internshipId: '5', entryId: '1', status: 'APPROVED', comment: undefined } });
    unmount();

    answerInternship([reviewed('APPROVED')]);
    renderInternship();
    expect(screen.queryByRole('button', { name: 'Hyväksy' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Peru hyväksyntä' }));
    expect(review).toHaveBeenLastCalledWith({ variables: { internshipId: '5', entryId: '1', status: null, comment: undefined } });
  });

  it('rejects a workday only with a reason', async () => {
    const review = vi.fn().mockResolvedValue({ data: { reviewWorkday: { success: true, status: 200 } } });
    answerMutations({ ReviewWorkday: review });
    answerInternship([reviewed(null)]);
    renderInternship();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hylkää' }));
    await user.click(screen.getByRole('button', { name: 'Hylkää työpäivä' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Kerro, miksi työpäivä hylätään.');
    expect(review).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Hylkäyksen syy'), '<p>Ajat väärin.</p>');
    await user.click(screen.getByRole('button', { name: 'Hylkää työpäivä' }));
    await waitFor(() => expect(review).toHaveBeenCalledWith({ variables: { internshipId: '5', entryId: '1', status: 'REJECTED', comment: '<p>Ajat väärin.</p>' } }));
    await waitFor(() => expect(screen.queryByLabelText('Hylkäyksen syy')).not.toBeInTheDocument());
  });

  it('approves all the unreviewed workdays as written', async () => {
    const approve = vi.fn().mockResolvedValue({ data: { approveWorkdays: { success: true, status: 200, approved: 2 } } });
    answerMutations({ ApproveWorkdays: approve });
    answerInternship([{ ...reviewed(null), id: '1' }, { ...reviewed('REJECTED'), id: '2' }, { ...reviewed(null), id: '3' }, { ...reviewed('APPROVED'), id: '4' }]);
    renderInternship();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hyväksy kaikki (2)' }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith({ variables: { internshipId: '5', entryIds: ['1', '3'] } }));
    expect(await screen.findByRole('status')).toHaveTextContent('Hyväksytty 2 työpäivää.');
  });

  it('changes and removes only their own comments', async () => {
    answerQueries({
      JobSupervisorSession: session,
      SupervisorInternship: { supervisorInternship: { success: true, status: 200, internship: { ...summary, entries: [workday('1', [comment('9', '7'), comment('10', '99', '<p>Toisen</p>')])] } } },
    });
    const remove = vi.fn().mockResolvedValue({ data: { deleteDiaryComment: { success: true, status: 200 } } });
    answerMutations({ DeleteDiaryComment: remove });
    renderInternship();

    expect(screen.getAllByRole('button', { name: 'Muokkaa kommenttia' })).toHaveLength(1);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Poista kommentti' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ variables: { id: '9' } }));
  });

  it('an ended session takes the supervisor to the login', async () => {
    answerQueries({
      JobSupervisorSession: session,
      SupervisorInternship: { supervisorInternship: { success: false, status: 401 } },
    });
    renderInternship();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/supervisor/login'));
  });
});

describe('reminder of workdays not written', () => {
  const reminder = { internshipId: '6', workplaceName: 'Yritys Oy', lastEntryAt: null, weekdaysWithoutWorktime: 3 };

  it('names the workplace when there is one', () => {
    expect(internshipReminderText(reminder)).toBe('Harjoittelujaksoon (Yritys Oy) ei ole kirjattu työpäiviä 3 arkipäivään.');
    expect(internshipReminderText({ ...reminder, workplaceName: null })).toBe('Harjoittelujaksoon ei ole kirjattu työpäiviä 3 arkipäivään.');
  });

  it('the front page reminds of the internship and opens its diary', async () => {
    answerQueries({
      WorktimeReminders: { worktimeReminders: { projects: [], internships: [reminder] } },
    });
    answerMutations({});
    render(
      <MemoryRouter initialEntries={['/studentdashboard']}>
        <Routes>
          <Route path="/studentdashboard" element={<WorktimeCard studentId={1} projects={[]} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    const status = screen.getByRole('status');
    expect(within(status).getByText(/Harjoittelujaksoon \(Yritys Oy\) ei ole kirjattu työpäiviä 3 arkipäivään/)).toBeInTheDocument();
    await userEvent.click(within(status).getByRole('link', { name: 'Kirjaa työpäivä' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/studentdashboard/internships/6');
  });
});

describe('job supervisor and osaamiset', () => {
  const requirement = (id: string, description: string, extra: object = {}) => ({ id, description, acknowledgement: null, observation: null, ...extra });
  const competences = {
    unit: { id: '6816480', name: 'Ohjelmointi', peruste: { id: '7861752', name: 'Tieto- ja viestintätekniikan perustutkinto' } },
    unitCompletion: null,
    groups: [{
      id: '1', title: 'Opiskelija ohjelmoi',
      requirements: [
        requirement('11', 'suunnittelee ohjelman', { acknowledgement: { method: 'PROJECT', acknowledgedAt: '2026-11-20T10:00:00Z', thisInternship: false } }),
        requirement('12', 'testaa ohjelman', {
          observation: { competenceRequirementId: '12', demonstrated: true, comment: '<p>Hyvin <em>testattu</em>.</p>', author: { id: '7', firstName: 'Maija', lastName: 'Ohjaaja' }, createdAt: '2026-12-08T10:00:00Z', updatedAt: '2026-12-08T10:00:00Z' },
        }),
        requirement('13', 'dokumentoi ohjelman'),
      ],
    }],
  };
  const succeeded = vi.fn((result: { success?: boolean } | null | undefined) => !!result?.success);

  beforeEach(() => {
    succeeded.mockClear();
    answerQueries({ SupervisorInternshipCompetences: { supervisorInternshipCompetences: { status: 200, success: true, competences } } });
  });

  it('shows the unit\'s ePerusteet, what the student has gained and the own observations', () => {
    answerMutations({});
    render(<MemoryRouter><SupervisorCompetences internshipId="5" succeeded={succeeded} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /Tutkinnon perusteet ePerusteissa/ })).toHaveAttribute('href', 'https://eperusteet.opintopolku.fi/#/fi/ammatillinen/7861752/tiedot');
    expect(screen.getByText('Osaamisia', { exact: false })).toHaveTextContent('Osaamisia 3 · Hankittu 1 · Merkitty osoitetuksi 1');
    expect(screen.getByText('Hankittu projektissa 20.11.2026')).toBeInTheDocument();
    const testing = screen.getByText('testaa ohjelman').closest('li')!;
    expect(within(testing).getByRole('checkbox', { name: 'Osoitettu työpaikalla' })).toBeChecked();
    expect(within(testing).getByText('testattu').tagName).toBe('EM');
  });

  it('marks an osaaminen shown at work, keeping no comment', async () => {
    const save = vi.fn().mockResolvedValue({ data: { setCompetenceObservation: { status: 200, success: true } } });
    answerMutations({ SetCompetenceObservation: save });
    render(<MemoryRouter><SupervisorCompetences internshipId="5" succeeded={succeeded} /></MemoryRouter>);
    const documenting = screen.getByText('dokumentoi ohjelman').closest('li')!;
    await userEvent.click(within(documenting).getByRole('checkbox', { name: 'Osoitettu työpaikalla' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ variables: { internshipId: '5', competenceId: '13', demonstrated: true, comment: null } }));
  });

  it('comments on an osaaminen without marking it, and unmarking keeps the comment', async () => {
    const save = vi.fn().mockResolvedValue({ data: { setCompetenceObservation: { status: 200, success: true } } });
    answerMutations({ SetCompetenceObservation: save });
    render(<MemoryRouter><SupervisorCompetences internshipId="5" succeeded={succeeded} /></MemoryRouter>);
    const user = userEvent.setup();
    const documenting = screen.getByText('dokumentoi ohjelman').closest('li')!;
    await user.click(within(documenting).getByRole('button', { name: 'Kommentoi' }));
    await user.type(within(documenting).getByLabelText('Kommentti'), '<p>Harjoitellaan.</p>');
    await user.click(within(documenting).getByRole('button', { name: 'Tallenna kommentti' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ variables: { internshipId: '5', competenceId: '13', demonstrated: false, comment: '<p>Harjoitellaan.</p>' } }));

    const testing = screen.getByText('testaa ohjelman').closest('li')!;
    await user.click(within(testing).getByRole('checkbox', { name: 'Osoitettu työpaikalla' }));
    await waitFor(() => expect(save).toHaveBeenLastCalledWith({ variables: { internshipId: '5', competenceId: '12', demonstrated: false, comment: '<p>Hyvin <em>testattu</em>.</p>' } }));
  });

  it('tells when the internship has no unit', () => {
    answerQueries({ SupervisorInternshipCompetences: { supervisorInternshipCompetences: { status: 200, success: true, competences: null } } });
    answerMutations({});
    render(<MemoryRouter><SupervisorCompetences internshipId="5" succeeded={succeeded} /></MemoryRouter>);
    expect(screen.getByText('Harjoittelujaksoon ei ole liitetty tutkinnon osaa.')).toBeInTheDocument();
  });
});
