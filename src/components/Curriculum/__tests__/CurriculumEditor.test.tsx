// The content editor: units, themes and projects side by side with their gaps, the chosen
// theme or project edited beside them, and unsaved changes kept from being lost.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

type FormProps = {
  onSaved: () => void; onCancel: () => void; onDirtyChange?: (dirty: boolean) => void;
  saveRef?: { current: (() => Promise<boolean>) | null };
};
// The form: its save is given to the editor (saveRef) and calls formSave; "Enter" is a save from within it.
const { form, formSave } = vi.hoisted(() => {
  const formSave = vi.fn<() => Promise<boolean>>();
  const form = (label: string) => ({ onSaved, onCancel, onDirtyChange, saveRef, ...props }: FormProps & Record<string, string>) => {
    if (saveRef) saveRef.current = async () => {
      const ok = await formSave();
      if (ok) onSaved();
      return ok;
    };
    return (
      <div>
        <p>{label} {props.partId ?? props.projectId}</p>
        <button type="button" onClick={() => onDirtyChange?.(true)}>Muuta</button>
        <button type="button" onClick={onSaved}>Enter</button>
        <button type="button" onClick={onCancel}>Hylkää</button>
      </div>
    );
  };
  return { form, formSave };
});
vi.mock('@/components/Routes/EditPart', () => ({ PartEditForm: form('Teeman muokkaus') }));
vi.mock('@/components/Routes/EditProject', () => ({ ProjectEditForm: form('Projektin muokkaus') }));

import CurriculumEditor from '../CurriculumEditor';

const project = (id: string, name: string, competences: number[], extra = {}) =>
  ({ id, name, isActive: true, type: 'NORMAL', competenceRequirements: competences.map(c => ({ id: c })), ...extra });

const units = [
  {
    id: 1, name: 'Ohjelmointi', scope: 15, isMandatory: true, isActive: true, isLocal: false,
    competenceRequirementGroups: [{ id: 1, title: 'Opiskelija osaa', requirements: [
      { id: 11, description: 'kirjoittaa ohjelman' }, { id: 12, description: 'testata ohjelman' },
    ] }],
    parts: [
      { id: 10, name: 'Python', projects: [project('100', 'Kaverilista', [11]), project('101', 'Visa', [], { type: 'QUICK_TEST' })] },
      { id: 20, name: 'JavaScript', projects: [] },
    ],
  },
  { id: 2, name: 'Tietoverkot', scope: 10, isMandatory: false, isActive: true, isLocal: false, competenceRequirementGroups: [], parts: [] },
  { id: 3, name: 'Vanha osa', scope: 5, isMandatory: false, isActive: false, isLocal: false, competenceRequirementGroups: [], parts: [] },
];

const mutate = vi.fn();
const opName = (doc: { definitions: { name?: { value: string } }[] }) => doc.definitions[0].name?.value;

beforeEach(() => {
  addAlert.mockReset();
  mutate.mockReset();
  formSave.mockReset().mockResolvedValue(true);
  vi.mocked(useMutation).mockImplementation(((doc: Parameters<typeof opName>[0]) => [
    (options: object) => mutate(opName(doc), options), { loading: false },
  ]) as never);
  vi.mocked(useQuery).mockImplementation(((doc: { definitions: { name?: { value: string } }[] }) =>
    doc.definitions[0].name?.value === 'GetQualifications'
      ? { data: { qualifications: [{ id: 5, name: 'Tieto- ja viestintätekniikan perustutkinto', diaarinumero: 'OPH-1' }] }, loading: false }
      : { data: { qualification: { id: '5', name: 'Tieto- ja viestintätekniikan perustutkinto', units } }, loading: false }) as never);
});

let location: { pathname: string; search: string; state: unknown };
function Where() {
  const current = useLocation();
  location = current;
  return null;
}

const renderAt = (search = '') => render(
  <MemoryRouter initialEntries={[`/curriculum${search}`]}>
    <Routes>
      <Route path="*" element={<><CurriculumEditor /><Where /></>} />
    </Routes>
  </MemoryRouter>,
);

describe('CurriculumEditor', () => {
  it('shows the qualification\'s gaps, and the units with theirs', () => {
    renderAt();
    const unitList = screen.getByRole('list', { name: 'Tutkinnon osat' });
    const programming = within(unitList).getByRole('button', { name: /^Ohjelmointi/ });
    expect(programming).toHaveTextContent('1/2 osaamista ilman projektia');
    expect(within(unitList).getByRole('button', { name: /^Tietoverkot/ })).toHaveTextContent('Ei teemoja');
    expect(within(unitList).getByRole('button', { name: /^Vanha osa/ })).toHaveTextContent('Ei käytössä');

    const gaps = screen.getByRole('list', { name: 'Puutteet' });
    expect(gaps).toHaveTextContent('1 tutkinnon osaa ilman teemoja');
    expect(gaps).toHaveTextContent('1 teemaa ilman projekteja');
    expect(gaps).toHaveTextContent('1 projektia ilman osaamisia');
    expect(gaps).toHaveTextContent('1 osaamista, joita mikään aktiivinen projekti ei kerrytä');
  });

  it('opens a unit\'s themes and osaamiset, a theme\'s projects and a project for editing', async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole('button', { name: /^Ohjelmointi/ }));
    expect(location.search).toBe('?q=5&unit=1');
    const themes = screen.getByRole('list', { name: 'Teemat' });
    expect(within(themes).getByRole('button', { name: /^Python/ })).toHaveTextContent('1 ilman osaamisia');
    expect(within(themes).getByRole('button', { name: /^JavaScript/ })).toHaveTextContent('Ei projekteja');
    const competences = screen.getByRole('list', { name: 'Opiskelija osaa' });
    expect(within(competences).getByText('testata ohjelman').closest('li')).toHaveTextContent('Mikään aktiivinen projekti ei kerrytä tätä osaamista.');

    // A project that gives an osaaminen opens from the overview.
    await user.click(within(competences).getByRole('button', { name: 'Kaverilista' }));
    expect(location.search).toBe('?q=5&unit=1&part=10&project=100');
    expect(screen.getByText('Projektin muokkaus 100')).toBeInTheDocument();

    const projects = screen.getByRole('list', { name: 'Projektit' });
    expect(within(projects).getByRole('button', { name: /^Visa/ })).toHaveTextContent('Ei osaamisia');
    expect(within(projects).getByRole('button', { name: /^Visa/ })).toHaveTextContent('Pikatesti');
    await user.click(screen.getByRole('button', { name: /^JavaScript/ }));
    expect(screen.getByText('Teeman muokkaus 20')).toBeInTheDocument();
  });

  it('asks before unsaved changes are left, and tells of a save', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    expect(screen.getByText('Teeman muokkaus 10')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Muuta' }));
    await user.click(screen.getByRole('button', { name: /^JavaScript/ }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Hylätäänkö tallentamattomat muutokset?');
    await user.click(screen.getByRole('button', { name: 'Jatka muokkausta' }));
    expect(screen.getByText('Teeman muokkaus 10')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^JavaScript/ }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hylkää muutokset' }));
    expect(screen.getByText('Teeman muokkaus 20')).toBeInTheDocument();

    // Enter in the form saves it on its own.
    await user.click(screen.getByRole('button', { name: 'Enter' }));
    expect(addAlert).toHaveBeenCalledWith('Teema tallennettiin.', 'success');
    await user.click(screen.getByRole('button', { name: /^Python/ }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('shows only what has gaps when chosen', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    await user.click(screen.getByRole('checkbox', { name: 'Näytä vain puutteelliset' }));
    expect(screen.queryByRole('button', { name: /^Tietoverkot/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Vanha osa/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Projektit' })).queryByRole('button', { name: /^Kaverilista/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Projektit' })).getByRole('button', { name: /^Visa/ })).toBeInTheDocument();
  });

  it('adds a theme to the chosen unit and a project to the chosen theme, and comes back', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    await user.click(within(screen.getByRole('region', { name: 'Projektit' })).getByRole('button', { name: 'Uusi' }));
    expect(location.pathname).toBe('/teacherprojects/new');
    expect(location.state).toEqual({ includedInParts: [{ id: 10, name: 'Python' }], returnTo: '/curriculum?q=5&unit=1&part=10' });
  });

  it('adds a theme to the chosen unit', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=2');
    await user.click(within(screen.getByRole('region', { name: 'Teemat' })).getByRole('button', { name: 'Uusi' }));
    expect(location.pathname).toBe('/qualificationunitparts/new');
    expect(location.state).toEqual({ parentQualificationUnit: { id: 2, name: 'Tietoverkot' }, returnTo: '/curriculum?q=5&unit=2' });
  });

  it('saves the theme being edited with the "Tallenna" above, and tells what is unsaved', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    const save = screen.getByRole('button', { name: 'Tallenna' });
    expect(save).toBeDisabled();
    expect(screen.getByText('Kaikki muutokset on tallennettu')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Muuta' }));
    expect(screen.getByText('Tallentamatta: teema')).toBeInTheDocument();
    await user.click(save);
    expect(formSave).toHaveBeenCalledTimes(1);
    expect(addAlert).toHaveBeenCalledWith('Tallennettu: teema.', 'success');
    expect(addAlert).not.toHaveBeenCalledWith('Teema tallennettiin.', 'success');
    expect(screen.getByText('Kaikki muutokset on tallennettu')).toBeInTheDocument();
  });

  it('saves with Ctrl+S, and a failed save keeps the changes', async () => {
    formSave.mockResolvedValue(false);
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10&project=100');
    await user.click(screen.getByRole('button', { name: 'Muuta' }));
    await user.keyboard('{Control>}s{/Control}');
    expect(formSave).toHaveBeenCalledTimes(1);
    expect(addAlert).not.toHaveBeenCalled();
    expect(screen.getByText('Tallentamatta: projekti')).toBeInTheDocument();
  });

  it('discards everything unsaved after confirming', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    await user.click(screen.getByRole('button', { name: 'Muuta' }));
    await dragDown(screen.getByRole('button', { name: 'Siirrä: Python' }));
    expect(screen.getByText('Tallentamatta: teema, teemojen järjestys')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hylkää muutokset' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hylkää muutokset' }));
    expect(screen.getByText('Kaikki muutokset on tallennettu')).toBeInTheDocument();
    expect(screen.queryByText('Järjestys muuttunut.')).not.toBeInTheDocument();
  });

  it('puts a unit\'s themes in a new order by dragging, and saves it with the "Tallenna" above', async () => {
    mutate.mockResolvedValue({ data: { updatePartOrder: { success: true, message: null } } });
    const user = userEvent.setup();
    renderAt('?q=5&unit=1');
    expect(screen.queryByText('Järjestys muuttunut.')).not.toBeInTheDocument();
    await dragDown(screen.getByRole('button', { name: 'Siirrä: Python' }));
    expect(screen.getByText('Järjestys muuttunut.')).toBeInTheDocument();
    expect(screen.getByText('Tallentamatta: teemojen järjestys')).toBeInTheDocument();
    const themes = screen.getByRole('list', { name: 'Teemat' });
    expect(within(themes).getAllByRole('button', { name: /^(Python|JavaScript)/ }).map(b => b.textContent)).toEqual([
      expect.stringContaining('JavaScript'), expect.stringContaining('Python'),
    ]);

    // Another unit would lose the new order: asked first.
    await user.click(screen.getByRole('button', { name: /^Tietoverkot/ }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Jatka muokkausta' }));

    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith('Mutation', expect.objectContaining({ variables: { unitId: '1', partOrder: ['20', '10'] }, refetchQueries: ['CurriculumTree'] }));
    expect(addAlert).toHaveBeenCalledWith('Tallennettu: teemojen järjestys.', 'success');
    expect(screen.queryByText('Järjestys muuttunut.')).not.toBeInTheDocument();
  });

  it('saves the theme first and then its projects\' new order, and tells of a failure', async () => {
    const order: string[] = [];
    formSave.mockImplementation(async () => { order.push('form'); return true; });
    mutate.mockImplementation(async (name: string) => {
      order.push(name);
      return { data: { updatePartProjectOrder: { success: false, message: 'Teeman projektit ovat muuttuneet.' } } };
    });
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    await dragDown(screen.getByRole('button', { name: 'Siirrä: Kaverilista' }));
    await user.click(screen.getByRole('button', { name: 'Muuta' }));
    expect(screen.getByText('Tallentamatta: teema, projektien järjestys')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    // The theme's save would put back its own order, so the new order is saved after it.
    expect(order).toEqual(['form', 'UpdatePartProjectOrder']);
    expect(mutate).toHaveBeenCalledWith('UpdatePartProjectOrder', expect.objectContaining({ variables: { partId: '10', projectOrder: ['101', '100'] } }));
    expect(addAlert).toHaveBeenCalledWith('Teeman projektit ovat muuttuneet.', 'error');
    expect(addAlert).toHaveBeenCalledWith('Tallennettu: teema.', 'success');
    expect(screen.getByText('Järjestys muuttunut.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Peru' }));
    expect(screen.queryByText('Järjestys muuttunut.')).not.toBeInTheDocument();
  });

  it('does not put the lists in order while only the gaps are shown', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    await user.click(screen.getByRole('checkbox', { name: 'Näytä vain puutteelliset' }));
    expect(screen.queryByRole('button', { name: /^Siirrä/ })).not.toBeInTheDocument();
  });

  it('searches units, themes and projects by name, without dragging meanwhile', async () => {
    const user = userEvent.setup();
    renderAt('?q=5&unit=1&part=10');
    const search = screen.getByRole('searchbox', { name: 'Hae tutkinnon osaa, teemaa tai projektia' });
    await user.type(search, 'visa');
    const unitList = screen.getByRole('list', { name: 'Tutkinnon osat' });
    expect(within(unitList).getAllByRole('button').map(b => b.textContent)).toEqual([expect.stringContaining('Ohjelmointi')]);
    expect(within(screen.getByRole('list', { name: 'Teemat' })).getAllByRole('button').map(b => b.textContent)).toEqual([expect.stringContaining('Python')]);
    expect(within(screen.getByRole('list', { name: 'Projektit' })).getAllByRole('button').map(b => b.textContent)).toEqual([expect.stringContaining('Visa')]);
    expect(screen.queryByRole('button', { name: /^Siirrä/ })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'tietoverkot');
    expect(within(unitList).getAllByRole('button')).toHaveLength(1);
    await user.type(search, 'x');
    expect(screen.getAllByText('Haulla ei löytynyt.').length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(search).toHaveValue('');
    expect(within(unitList).getAllByRole('button')).toHaveLength(3);
  });
});

/** Moves the item one place down with the keyboard, as a user without a mouse would. */
async function dragDown(handle: HTMLElement) {
  handle.focus();
  fireEvent.keyDown(handle, { key: ' ', keyCode: 32 });
  await new Promise(resolve => setTimeout(resolve, 0));
  fireEvent.keyDown(handle, { key: 'ArrowDown', keyCode: 40 });
  await new Promise(resolve => setTimeout(resolve, 0));
  fireEvent.keyDown(handle, { key: ' ', keyCode: 32 });
  await new Promise(resolve => setTimeout(resolve, 50));
}
