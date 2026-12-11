// The teacher's etenemissuunnitelma: a start computed from the HOKS, edited, saved and removed.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
const { roleState } = vi.hoisted(() => ({ roleState: { role: 'TEACHER' } }));
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => ({ isAdmin: roleState.role === 'ADMIN' }) }));
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));
const { downloadSchedulePdf } = vi.hoisted(() => ({ downloadSchedulePdf: vi.fn() }));
vi.mock('@/lib/study-schedule-pdf', () => ({ downloadSchedulePdf, downloadCertificatePdf: vi.fn() }));

import StudyScheduleTab from '../StudyScheduleTab';

const student = {
  id: '5', firstName: 'Maija', lastName: 'Meikäläinen', groupId: 'TVT24',
  studyingQualification: { id: '1', name: 'Tieto- ja viestintätekniikan perustutkinto' },
  studyingQualificationTitle: null,
  assignedQualificationUnits: [{
    id: '7', name: 'Ohjelmointi', scope: 45,
    parts: [
      { id: '30', name: 'OHJ2: Tiimityöskentely', projects: [
        { id: '100', name: 'Python tiimityö', duration: '5', competenceRequirements: [] },
        { id: '101', name: 'Jo hyväksytty', duration: '3', competenceRequirements: [] },
      ] },
      { id: '32', name: 'OHJ4: JavaScript-ohjelmointi', projects: [{ id: '102', name: 'JS: CanvasAPI', duration: null, competenceRequirements: [] }] },
    ],
  }],
  assignedProjects: [{ projectId: '101', projectStatus: 'ACCEPTED', startDate: null }],
};

const savedSchedule = {
  studentId: '5', title: 'Suunnitelma lukuvuotta 2026–2027 varten', startDate: '2026-12-14', studiesStartDate: null,
  rows: [{ key: 'p100', kind: 'PROJECT', projectId: '100', unitId: '7', theme: 'OHJ2', label: 'Python tiimityö', days: 5, note: '', __typename: 'StudyScheduleRow' }],
  breaks: [] as { key: string; label: string; start: string; end: string }[],
  notes: '', updatedAt: '2026-12-10T10:00:00Z', updatedBy: { id: '2', firstName: 'Olli', lastName: 'Opettaja' },
};

const save = vi.fn();
const remove = vi.fn();
let schedule: typeof savedSchedule | null = null;
// The school's holidays of 2026–2027 (Ylläpito > Lomat).
const holidays = [
  { id: '1', label: 'Joululoma', start: '2026-12-21', end: '2027-01-03', updatedAt: '2026-08-01T00:00:00Z', updatedBy: null },
  { id: '2', label: 'Kesäloma', start: '2027-06-07', end: '2027-08-15', updatedAt: '2026-08-01T00:00:00Z', updatedBy: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  schedule = null;
  roleState.role = 'TEACHER';
  vi.mocked(useQuery).mockImplementation(((query: { definitions: { kind: string; name?: { value: string } }[] }) => {
    const name = query.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;
    if (name === 'StudyScheduleData') {
      return {
        loading: false, error: undefined,
        data: {
          studySchedule: { success: true, schedule },
          student: { student },
          studentCompetences: { competences: [], unitCompletions: [] },
          internships: { internships: [] },
        },
      };
    }
    if (name === 'SchoolHolidays') return { loading: false, data: { schoolHolidays: { success: true, holidays } } };
    return { loading: false, data: undefined };
  }) as unknown as typeof useQuery);
  vi.mocked(useMutation).mockImplementation(((mutation: { definitions: { kind: string; name?: { value: string } }[] }) => {
    const name = mutation.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;
    return [name === 'RemoveStudySchedule' ? remove : save, { loading: false }];
  }) as unknown as typeof useMutation);
  save.mockImplementation(async ({ variables }) => ({
    data: { saveStudySchedule: { success: true, schedule: { ...savedSchedule, ...variables.schedule, updatedAt: '2026-12-11T10:00:00Z' } } },
  }));
  remove.mockResolvedValue({ data: { removeStudySchedule: { success: true } } });
});

describe('StudyScheduleTab', () => {
  it('computes a start from the HOKS: projects not done, in order, with the missing duration shown', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><StudyScheduleTab studentId="5" /></MemoryRouter>);
    expect(screen.getByText(/pohjaan tulee 2 projektia, joista 1 ilman kestoa/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Aloituspäivä'), { target: { value: '2026-12-14' } });
    await user.click(screen.getByRole('button', { name: /Laske suunnitelman pohja/ }));

    expect(screen.getByLabelText('Otsikko')).toHaveValue('Suunnitelma lukuvuotta 2026–2027 varten');
    expect(screen.getByLabelText('Nimi: Python tiimityö')).toHaveValue('Python tiimityö');
    expect(screen.queryByLabelText('Nimi: Jo hyväksytty')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Teema: JS: CanvasAPI')).toHaveValue('OHJ4');
    expect(screen.getByText('1 riviltä puuttuu kesto')).toBeInTheDocument();
    // Python tiimityö 14.–18.12., then joululoma; CanvasAPI has no duration yet.
    const python = screen.getByLabelText('Nimi: Python tiimityö').closest('tr')!;
    expect(within(python).getByText('18.12.2026')).toBeInTheDocument();
    expect(screen.queryByText(/Joululoma 21\.12\./)).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Kesto koulupäivinä: JS: CanvasAPI'));
    await user.type(screen.getByLabelText('Kesto koulupäivinä: JS: CanvasAPI'), '5');
    expect(screen.getByText(/Joululoma 21\.12\.–3\.1\.2027/)).toBeInTheDocument();
    const canvas = screen.getByLabelText('Nimi: JS: CanvasAPI').closest('tr')!;
    expect(within(canvas).getByText('11.1.2027')).toBeInTheDocument(); // loppiainen skipped
    expect(screen.getByText('Arvioitu valmistuminen 11.1.2027')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lisää näyttö/ }));
    expect(screen.getByLabelText('Nimi: Näyttö')).toHaveValue('Näyttö');

    await user.click(screen.getByRole('button', { name: /Tallenna/ }));
    const sent = save.mock.calls[0][0].variables;
    expect(sent.studentId).toBe('5');
    expect(sent.schedule.rows.map((r: { label: string; days: number; kind: string }) => [r.label, r.days, r.kind])).toEqual([
      ['Python tiimityö', 5, 'PROJECT'], ['JS: CanvasAPI', 5, 'PROJECT'], ['Näyttö', 20, 'DEMO'],
    ]);
    expect(addAlert).toHaveBeenCalledWith('Etenemissuunnitelma tallennettu.', 'success');
    expect(screen.getByRole('button', { name: /Tallenna/ })).toBeDisabled();
  });

  it('a saved plan is edited: moved, its unsaved state told, a PDF made, and removed', async () => {
    schedule = savedSchedule;
    const user = userEvent.setup();
    render(<MemoryRouter><StudyScheduleTab studentId="5" /></MemoryRouter>);
    expect(screen.getByText(/Tallennettu 10\.12\.2026 \(Olli Opettaja\)/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tallenna/ })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Lisää muu rivi/ }));
    await user.type(screen.getAllByLabelText('Nimi: Muu').at(-1)!, 'Työelämäjakso');
    await user.click(screen.getByRole('button', { name: 'Siirrä ylös: Työelämäjakso' }));
    const names = screen.getAllByLabelText(/^Nimi: /).map(input => (input as HTMLInputElement).value);
    expect(names).toEqual(['Työelämäjakso', 'Python tiimityö']);
    expect(screen.getByText('Tallentamattomia muutoksia')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lisää puuttuvat projektit \(1\)/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lataa PDF/ }));
    expect(downloadSchedulePdf).toHaveBeenCalledWith(
      expect.objectContaining({ rows: expect.arrayContaining([expect.objectContaining({ label: 'Työelämäjakso' })]) }),
      expect.arrayContaining([expect.objectContaining({ label: 'Joululoma', start: '2026-12-21' })]),
      expect.objectContaining({ firstName: 'Maija', qualificationName: 'Tieto- ja viestintätekniikan perustutkinto' }),
      '2026-12-10',
    );

    await user.click(screen.getByRole('button', { name: 'Poista suunnitelma' }));
    await user.click(screen.getByRole('button', { name: 'Poista' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ variables: { studentId: '5' } }));
    expect(screen.getByRole('button', { name: /Laske suunnitelman pohja/ })).toBeInTheDocument();
  });

  it('tells when the school years of the plan have no holidays; an admin gets a link to set them', async () => {
    schedule = { ...savedSchedule, rows: [{ ...savedSchedule.rows[0], days: 200 }] };
    roleState.role = 'ADMIN';
    const { unmount } = render(<MemoryRouter><StudyScheduleTab studentId="5" /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('Lukuvuoden 2027–2028 lomia ei ole syötetty');
    expect(screen.getByRole('link', { name: 'Syötä lomat' })).toHaveAttribute('href', '/holidays');
    unmount();

    roleState.role = 'TEACHER';
    render(<MemoryRouter><StudyScheduleTab studentId="5" /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('Pyydä pääkäyttäjää');
    expect(screen.queryByRole('link', { name: 'Syötä lomat' })).not.toBeInTheDocument();
  });
});
