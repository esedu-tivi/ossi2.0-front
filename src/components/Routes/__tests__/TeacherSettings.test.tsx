// The teacher's settings: the kinds to follow on the left, the chosen kind's list on the right.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import TeacherSettings from '../TeacherSettings';

const settings = {
  assignedStudentGroups: { studentGroups: [{ id: '1', groupId: 'TVT25' }] },
  assignedTeachingProjects: { assignedProjects: [] },
  assignedTags: { tags: [] },
  studentGroups: { studentGroups: [{ id: '1', groupId: 'TVT25', studentCount: 20 }, { id: '2', groupId: 'TVT24', studentCount: 1 }] },
  projects: { projects: [{ id: '7', name: 'Laskin', isActive: true, tags: [{ id: 4 }] }] },
  projectTags: { projectTags: [{ id: 4, name: 'Python' }] },
  teachingQualificationUnits: { qualificationUnits: [{ id: '100', name: 'Ohjelmointi' }] },
  followedParts: { parts: [{ id: '11' }] },
  parts: {
    parts: [
      { id: '10', name: 'OHJ1', parentQualificationUnit: { id: '100', name: 'Ohjelmointi' } },
      { id: '11', name: 'TVP 0', parentQualificationUnit: { id: '200', name: 'Perustehtävät' } },
      { id: '12', name: 'TVP 1', parentQualificationUnit: { id: '200', name: 'Perustehtävät' } },
    ],
  },
};

const mutations: Record<string, ReturnType<typeof vi.fn>> = {};
const operation = (doc: { definitions: { name?: { value: string } }[] }) => doc.definitions[0]?.name?.value ?? '';

beforeEach(() => {
  addAlert.mockReset();
  vi.mocked(useQuery).mockImplementation(((doc: never) => {
    const name = operation(doc);
    if (name === 'MyId') return { data: { me: { user: { id: '5' } } }, loading: false };
    if (name === 'TeacherSettings') return { data: settings, loading: false };
    return { data: undefined, loading: false };
  }) as never);
  vi.mocked(useMutation).mockImplementation(((doc: never) => {
    const name = operation(doc);
    mutations[name] ??= vi.fn();
    mutations[name].mockResolvedValue({ data: { updateFollowedPartAssigns: { success: true, message: null }, updateTeachingQualificationUnitAssigns: { success: true, message: null } } });
    return [mutations[name], { loading: false }];
  }) as never);
});

const renderSettings = (path = '/settings') => render(<MemoryRouter initialEntries={[path]}><TeacherSettings /></MemoryRouter>);
const nav = () => screen.getByRole('navigation', { name: 'Seurattavat' });

describe('TeacherSettings', () => {
  it('lists the kinds to follow with how many are followed, and shows the groups first', () => {
    renderSettings();
    const kinds = within(nav()).getAllByRole('button').map(button => button.textContent);
    expect(kinds).toEqual(['Ryhmät1', 'Tutkinnonosat1', 'Teemat1', 'Projektit0', 'Tagit0']);
    expect(screen.getByRole('heading', { name: 'Ryhmät' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Ryhmät' })).getAllByRole('checkbox')).toHaveLength(2);
  });

  it('shows the themes by unit, and saves the themes followed', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(within(nav()).getByRole('button', { name: /Teemat/ }));
    const list = screen.getByRole('list', { name: 'Teemat' });
    expect(within(list).getByText('Ohjelmointi')).toBeInTheDocument();
    expect(within(list).getByText('Perustehtävät')).toBeInTheDocument();
    // A theme of a followed unit is already followed through it.
    expect(within(list).getByText('tutkinnonosan kautta')).toBeInTheDocument();

    await user.click(within(list).getByText('TVP 1'));
    await user.click(within(list).getByText('TVP 0'));
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutations.UpdateFollowedPartAssigns).toHaveBeenCalledWith({ variables: { teacherId: '5', assignPartIds: ['12'], unassignPartIds: ['11'] } });
    expect(addAlert).toHaveBeenCalledWith('Teemat: muutokset tallennettu.', 'success');
  });

  it('keeps the choices not saved when moving between the kinds', async () => {
    const user = userEvent.setup();
    renderSettings('/settings?section=units');
    expect(screen.getByRole('heading', { name: 'Tutkinnonosat' })).toBeInTheDocument();
    await user.click(within(screen.getByRole('list', { name: 'Tutkinnonosat' })).getByText('Perustehtävät'));
    await user.click(within(nav()).getByRole('button', { name: /Ryhmät/ }));
    expect(within(nav()).getByLabelText('tallentamatta')).toBeInTheDocument();

    await user.click(within(nav()).getByRole('button', { name: /Tutkinnonosat/ }));
    expect(screen.getByText('+1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutations.UpdateTeachingQualificationUnitAssigns).toHaveBeenCalledWith({ variables: { teacherId: '5', assignQualificationUnitIds: ['200'], unassignQualificationUnitIds: [] } });
  });

  it('shows only the followed ones, and searches', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: 'Seuratut (1)' }));
    const list = screen.getByRole('list', { name: 'Ryhmät' });
    expect(within(list).getAllByRole('checkbox')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Kaikki (2)' }));
    await user.type(screen.getByRole('textbox', { name: 'Hae: Ryhmät' }), 'tvt24');
    expect(within(list).getByText('TVT24')).toBeInTheDocument();
    expect(within(list).queryByText('TVT25')).not.toBeInTheDocument();
  });
});
