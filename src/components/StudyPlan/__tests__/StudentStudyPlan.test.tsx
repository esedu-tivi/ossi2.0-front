// The teacher's HOKS tab: a compact header, and the tutkintonimike changed in a dialog
// opened beside it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
vi.mock('../UnitEditing', () => ({ UnitAdder: () => null, UnitRemoveButton: () => null }));

import StudentStudyPlan from '../StudentStudyPlan';

const unit = (id: number, name: string) => ({ id, name, scope: 10, competenceRequirementGroups: [], parts: [] });
const student = {
  id: '42', firstName: 'Tessi', lastName: 'Testaaja', groupId: 'Demo26V', qualificationCompletion: 'FULL_COMPLETION',
  studyingQualification: {
    id: 7, name: 'Tieto- ja viestintätekniikan perustutkinto', diaarinumero: 'OPH-6216-2025', validFrom: '2026-07-31T21:00:00Z',
    titles: [
      { id: 1, name: 'Ohjelmistokehittäjä', mandatoryUnits: [{ id: 10, name: 'Ohjelmointi' }] },
      { id: 2, name: 'Tieto- ja tietoliikennetekniikan asentaja', mandatoryUnits: [{ id: 20, name: 'Verkot' }] },
    ],
    units: [],
  },
  studyingQualificationTitle: { id: 1, name: 'Ohjelmistokehittäjä', mandatoryUnits: [{ id: 10, name: 'Ohjelmointi' }] },
  assignedQualificationUnits: [unit(10, 'Ohjelmointi')],
  assignedProjects: [],
};

const setTitle = vi.fn();

beforeEach(() => {
  setTitle.mockReset();
  vi.mocked(useMutation).mockReturnValue([setTitle, { loading: false }] as never);
  vi.mocked(useQuery).mockImplementation(((doc: { definitions: { kind: string; name?: { value: string } }[] }) =>
    doc.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value === 'StudentStudyPlan' ? { data: { student: { student } }, loading: false } : { data: undefined, loading: false }) as never);
});

describe('StudentStudyPlan', () => {
  it('shows the student and the qualification in a compact header, without a separate path card', () => {
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);
    expect(screen.getByText(/Tessi Testaaja/)).toBeInTheDocument();
    expect(screen.getByText('Tieto- ja viestintätekniikan perustutkinto')).toBeInTheDocument();
    expect(screen.getByText(/Peruste OPH-6216-2025, voimassa 1\.8\.2026 alkaen/)).toBeInTheDocument();
    expect(screen.queryByText('Opintopolku')).not.toBeInTheDocument();
    expect(screen.getByText('Tutkintonimike: Ohjelmistokehittäjä')).toBeInTheDocument();
  });

  it('changes the tutkintonimike in a dialog that shows what changes', async () => {
    setTitle.mockResolvedValue({ data: { setStudentQualificationTitle: { success: true } } });
    const user = userEvent.setup();
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'Vaihda' }));
    const dialog = screen.getByRole('dialog', { name: 'Tutkintonimike' });
    expect(within(dialog).getByRole('button', { name: 'Tallenna' })).toBeDisabled();

    await user.click(within(dialog).getByRole('combobox', { name: 'Tutkintonimike' }));
    await user.click(screen.getByRole('option', { name: 'Tieto- ja tietoliikennetekniikan asentaja' }));
    expect(dialog).toHaveTextContent('Ohjelmistokehittäjä → Tieto- ja tietoliikennetekniikan asentaja');
    expect(within(dialog).getByText('Verkot')).toBeInTheDocument();
    expect(within(dialog).getByText('Ohjelmointi')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Tallenna' }));
    expect(setTitle).toHaveBeenCalledWith({ variables: { studentId: '42', qualificationTitleId: '2' } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the dialog open and tells when the change is refused', async () => {
    setTitle.mockResolvedValue({ data: { setStudentQualificationTitle: { success: false, message: 'Ei oikeutta.' } } });
    const user = userEvent.setup();
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Vaihda' }));
    await user.click(screen.getByRole('combobox', { name: 'Tutkintonimike' }));
    await user.click(screen.getByRole('option', { name: 'Tieto- ja tietoliikennetekniikan asentaja' }));
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ei oikeutta.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('has no change button for a partial qualification', () => {
    vi.mocked(useQuery).mockImplementation((() => ({ data: { student: { student: { ...student, qualificationCompletion: 'PARTIAL_COMPLETION' } } }, loading: false })) as never);
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Vaihda' })).not.toBeInTheDocument();
    expect(screen.getByText('Osatutkinnon suorittaja')).toBeInTheDocument();
  });
  it('changes a whole-qualification student to a student of some units, telling what changes', async () => {
    setTitle.mockResolvedValue({ data: { setStudentQualificationCompletion: { success: true } } });
    const user = userEvent.setup();
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'Vaihda suoritustapa' }));
    const dialog = screen.getByRole('dialog', { name: 'Muuta tutkinnon osien suorittajaksi' });
    expect(dialog).toHaveTextContent('Tutkintonimike (Ohjelmistokehittäjä) poistetaan');
    expect(dialog).toHaveTextContent('nykyiset tutkinnon osat, projektit ja tunnustetut osaamiset säilyvät');

    await user.click(within(dialog).getByRole('button', { name: 'Vaihda suoritustapa' }));
    expect(setTitle).toHaveBeenCalledWith({ variables: { studentId: '42', qualificationCompletion: 'PARTIAL_COMPLETION' } });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('back to the whole qualification lists the mandatory units to add', async () => {
    const partial = {
      ...student, qualificationCompletion: 'PARTIAL_COMPLETION', studyingQualificationTitle: null,
      studyingQualification: { ...student.studyingQualification, units: [{ id: 10, name: 'Ohjelmointi', isMandatory: true }, { id: 30, name: 'Yrittäjyys', isMandatory: true }] },
    };
    vi.mocked(useQuery).mockImplementation((() => ({ data: { student: { student: partial } }, loading: false })) as never);
    const user = userEvent.setup();
    render(<MemoryRouter><StudentStudyPlan studentId="42" /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Vaihda suoritustapa' }));
    const dialog = screen.getByRole('dialog', { name: 'Muuta koko tutkinnon suorittajaksi' });
    expect(dialog).toHaveTextContent('Lisätään tutkinnon pakolliset osat: Yrittäjyys.');
  });
});
