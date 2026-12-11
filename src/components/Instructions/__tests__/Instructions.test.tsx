// Ohjeet: the list by category with a search, one instruction, and writing one.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));
const role = { canReview: true, loading: false };
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => role }));
// The editor as a plain text area.
vi.mock('@/components/common/plate-editor', () => ({
  default: ({ label, value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) => (
    <textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} />
  ),
}));

import InstructionsPage from '../InstructionsPage';
import InstructionPage from '../InstructionPage';
import InstructionEditor from '../InstructionEditor';
import { byCategory, searchInstructions, type Instruction } from '../instruction-types';

const instruction = (id: string, title: string, category: string | null, content = '', audience: Instruction['audience'] = 'ALL'): Instruction => ({
  id, title, category, content, audience, updatedAt: '2026-12-10T10:30:00Z', updatedBy: { id: '9', firstName: 'Olli', lastName: 'Opettaja' },
});

const instructions = [
  instruction('1', 'Teams', 'Ohjelmat', '<p>Asenna Teams.</p>'),
  instruction('2', 'VPN-yhteys', 'Yhteydet', '<h2>Asennus</h2><p>Lataa <strong>FortiClient</strong>.</p>'),
  instruction('3', 'Wlan', 'Yhteydet', '<p>Verkko Esedu.</p>', 'STAFF'),
  instruction('4', 'Tulostus', null, '<p>Tulostimet.</p>'),
];

const mutate = vi.fn();
const opName = (doc: { definitions: { kind: string; name?: { value: string } }[] }) =>
  doc.definitions.find(d => d.kind === 'OperationDefinition')?.name?.value;

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
  role.canReview = true;
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
  vi.mocked(useQuery).mockImplementation(((doc: Parameters<typeof opName>[0], options?: { variables?: { id?: string } }) => {
    if (opName(doc) === 'Instructions') return { data: { instructions: { success: true, message: null, instructions } }, loading: false };
    const found = instructions.find(i => i.id === options?.variables?.id) ?? null;
    return { data: { instruction: { success: !!found, status: found ? 200 : 404, message: found ? null : 'Ohjetta ei löytynyt.', instruction: found } }, loading: false };
  }) as never);
});

const renderAt = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/instructions" element={<InstructionsPage />} />
      <Route path="/instructions/new" element={<InstructionEditor />} />
      <Route path="/instructions/:id" element={<InstructionPage />} />
      <Route path="/instructions/:id/edit" element={<InstructionEditor />} />
    </Routes>
  </MemoryRouter>,
);

describe('instruction helpers', () => {
  it('groups by category in the order given, those without one under "Muut"', () => {
    expect(byCategory(instructions).map(g => [g.category, g.items.map(i => i.title)])).toEqual([
      ['Ohjelmat', ['Teams']], ['Yhteydet', ['VPN-yhteys', 'Wlan']], ['Muut', ['Tulostus']],
    ]);
  });

  it('finds every word of the search in the title, category or text', () => {
    expect(searchInstructions(instructions, 'forticlient').map(i => i.id)).toEqual(['2']);
    expect(searchInstructions(instructions, 'yhteydet esedu').map(i => i.id)).toEqual(['3']);
    expect(searchInstructions(instructions, '  ')).toHaveLength(4);
  });
});

describe('InstructionsPage', () => {
  it('lists the instructions by category with links, and searches them', async () => {
    const user = userEvent.setup();
    renderAt('/instructions');
    const connections = screen.getByRole('list', { name: 'Yhteydet' });
    expect(within(connections).getByRole('link', { name: /VPN-yhteys/ })).toHaveAttribute('href', '/instructions/2');
    expect(within(connections).getByRole('link', { name: /Wlan/ })).toHaveTextContent('Vain henkilökunnalle');
    expect(screen.getByRole('heading', { name: 'Muut' })).toBeInTheDocument();
    expect(screen.getByText('Asennus Lataa FortiClient.')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Hae ohjeista' }), 'teams');
    expect(screen.getByRole('link', { name: /Teams/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /VPN-yhteys/ })).not.toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Hae ohjeista' }));
    await user.type(screen.getByRole('searchbox', { name: 'Hae ohjeista' }), 'eduroam');
    expect(screen.getByText('Haulla ei löytynyt ohjeita.')).toBeInTheDocument();
  });

  it('shows "Uusi ohje" only to those who write instructions', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAt('/instructions');
    await user.click(screen.getByRole('button', { name: 'Uusi ohje' }));
    expect(screen.getByRole('heading', { name: 'Uusi ohje' })).toBeInTheDocument();
    unmount();

    role.canReview = false;
    renderAt('/instructions');
    expect(screen.queryByRole('button', { name: 'Uusi ohje' })).not.toBeInTheDocument();
  });

  it('tells when there are no instructions yet', () => {
    vi.mocked(useQuery).mockReturnValue({ data: { instructions: { success: true, message: null, instructions: [] } }, loading: false } as never);
    renderAt('/instructions');
    expect(screen.getByText(/Ohjeita ei ole vielä kirjoitettu/)).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });
});

describe('InstructionPage', () => {
  it('shows the instruction with who saved it last', () => {
    role.canReview = false;
    renderAt('/instructions/2');
    expect(screen.getByRole('heading', { level: 1, name: 'VPN-yhteys' })).toBeInTheDocument();
    expect(screen.getByText('Yhteydet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Asennus' })).toBeInTheDocument();
    expect(screen.getByText(/Päivitetty .*, Olli Opettaja/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Muokkaa' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kaikki ohjeet' })).toHaveAttribute('href', '/instructions');
  });

  it('tells when the instruction is not found', () => {
    renderAt('/instructions/99');
    expect(screen.getByRole('alert')).toHaveTextContent('Ohjetta ei löytynyt. Se on ehkä poistettu.');
  });

  it('deletes the instruction after confirming', async () => {
    mutate.mockResolvedValue({ data: { deleteInstruction: { success: true, message: null } } });
    const user = userEvent.setup();
    renderAt('/instructions/2');
    await user.click(screen.getByRole('button', { name: 'Poista' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Poistetaanko ohje "VPN-yhteys"?');
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Poista' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { id: '2' } });
    expect(addAlert).toHaveBeenCalledWith('Ohje poistettiin.', 'success');
    expect(screen.getByRole('heading', { name: 'Ohjeet' })).toBeInTheDocument();
  });
});

describe('InstructionEditor', () => {
  it('writes a new instruction and opens it', async () => {
    mutate.mockResolvedValue({ data: { createInstruction: { success: true, message: null, instruction: instruction('5', 'Eduroam', 'Yhteydet') } } });
    const user = userEvent.setup();
    renderAt('/instructions/new');
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Otsikko'), '  Eduroam ');
    await user.type(screen.getByLabelText('Aihe'), 'Yhteydet');
    await user.type(screen.getByRole('textbox', { name: 'Ohje' }), '<p>Kirjaudu.</p>');
    await user.click(screen.getByRole('checkbox', { name: /Vain henkilökunnalle/ }));
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { instruction: { title: 'Eduroam', category: 'Yhteydet', content: '<p>Kirjaudu.</p>', audience: 'STAFF' } } });
    expect(addAlert).toHaveBeenCalledWith('Ohje lisättiin.', 'success');
  });

  it('edits an instruction, and shows the error of a failed save', async () => {
    mutate.mockResolvedValue({ data: { updateInstruction: { success: false, message: 'Otsikko voi olla enintään 200 merkkiä.', instruction: null } } });
    const user = userEvent.setup();
    renderAt('/instructions/4/edit');
    expect(screen.getByRole('heading', { name: 'Muokkaa ohjetta' })).toBeInTheDocument();
    expect(screen.getByLabelText('Otsikko')).toHaveValue('Tulostus');
    expect(screen.getByLabelText('Aihe')).toHaveValue('');
    await user.type(screen.getByLabelText('Aihe'), 'Laitteet');
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { id: '4', instruction: { title: 'Tulostus', category: 'Laitteet', content: '<p>Tulostimet.</p>', audience: 'ALL' } } });
    expect(screen.getByRole('alert')).toHaveTextContent('Otsikko voi olla enintään 200 merkkiä.');
  });

  it('is not for those who do not write instructions', () => {
    role.canReview = false;
    renderAt('/instructions/new');
    expect(screen.getByRole('alert')).toHaveTextContent('Vain pääkäyttäjät ja opettajat voivat muokata ohjeita.');
  });
});
