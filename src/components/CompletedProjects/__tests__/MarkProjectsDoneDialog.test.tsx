// Marking projects done before OSSI 2 (e.g. in the old OSSI): chosen by unit, theme or project.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import MarkProjectsDoneDialog from '../MarkProjectsDoneDialog';
import type { StudentUnit } from '@/components/Routes/studentDashboard/StudentInactiveProjectList';
import type { StudentProject } from '@/types';

const project = (id: string, name: string) => ({ id, name, type: 'NORMAL', duration: 1 });
const units = [
  {
    id: 1, name: 'Ohjelmointi', parts: [
      { id: 10, name: 'OHJ1', projects: [project('100', 'Kaverilista'), project('101', 'Lämpötilamuunnin')] },
      // The same project in two themes is one choice.
      { id: 11, name: 'OHJ2', projects: [project('101', 'Lämpötilamuunnin'), project('102', 'Laskin')] },
    ],
  },
  { id: 2, name: 'Tietoverkot', parts: [{ id: 20, name: 'Verkot 1', projects: [project('200', 'Kaapelointi')] }] },
] as unknown as StudentUnit[];
const assignedProjects = [
  { projectStatus: 'ACCEPTED', parentProject: { id: '102', name: 'Laskin' } },
  { projectStatus: 'WORKING', parentProject: { id: '100', name: 'Kaverilista' } },
] as unknown as StudentProject[];

const mutate = vi.fn();
const onOpenChange = vi.fn();
const renderDialog = () => render(
  <MarkProjectsDoneDialog open onOpenChange={onOpenChange} studentId="42" studentName="Tessi Testaaja" units={units} assignedProjects={assignedProjects} />,
);

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
  onOpenChange.mockReset();
  mutate.mockResolvedValue({ data: { markStudentProjectsDone: { success: true, status: 200, message: null, marked: 2, alreadyDone: 0, acknowledged: 5 } } });
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
});

describe('MarkProjectsDoneDialog', () => {
  it('shows the accepted projects as done and the started ones with their status', () => {
    renderDialog();
    expect(screen.getByRole('checkbox', { name: /Laskin/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Laskin/ })).toBeChecked();
    expect(screen.getByText('(työn alla)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kuittaa tehdyiksi' })).toBeDisabled();
  });

  it('chooses a whole theme, and a project in two themes once', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole('checkbox', { name: 'OHJ1' }));
    expect(screen.getAllByRole('checkbox', { name: /Lämpötilamuunnin/ }).every(box => box.getAttribute('data-state') === 'checked')).toBe(true);
    // OHJ2's only project to choose is chosen with OHJ1.
    expect(screen.getByRole('checkbox', { name: 'OHJ2' })).toHaveAttribute('data-state', 'checked');
    expect(screen.getByRole('checkbox', { name: 'Ohjelmointi' })).toHaveAttribute('data-state', 'checked');
    expect(screen.getByRole('checkbox', { name: 'Tietoverkot' })).toHaveAttribute('data-state', 'unchecked');

    await user.click(screen.getByRole('button', { name: 'Kuittaa 2 projektia tehdyiksi' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { studentId: '42', projectIds: ['100', '101'], note: 'Tehty vanhassa OSSIssa.', acknowledgeCompetences: true } });
    expect(addAlert).toHaveBeenCalledWith('Kuitattu 2 projektia tehdyksi, 5 osaamista kuitattiin.', 'success');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a partly chosen unit, the teacher\'s own comment and no osaamiset', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole('checkbox', { name: /Kaverilista/ }));
    expect(screen.getByRole('checkbox', { name: 'Ohjelmointi' })).toHaveAttribute('data-state', 'indeterminate');
    await user.clear(screen.getByLabelText('Kommentti projekteihin'));
    await user.type(screen.getByLabelText('Kommentti projekteihin'), 'Tehty syksyllä 2025');
    await user.click(screen.getByRole('checkbox', { name: /Kuittaa samalla/ }));
    await user.click(screen.getByRole('button', { name: 'Kuittaa 1 projekti tehdyksi' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { studentId: '42', projectIds: ['100'], note: 'Tehty syksyllä 2025', acknowledgeCompetences: false } });
  });

  it('keeps the dialog open and tells why it was refused', async () => {
    mutate.mockResolvedValue({ data: { markStudentProjectsDone: { success: false, status: 403, message: 'Sinulla ei ole oikeutta tähän toimintoon.', marked: null, alreadyDone: null, acknowledged: null } } });
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole('checkbox', { name: 'Tietoverkot' }));
    await user.click(screen.getByRole('button', { name: 'Kuittaa 1 projekti tehdyksi' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Sinulla ei ole oikeutta');
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
