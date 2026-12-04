import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useApolloClient, useMutation, useQuery } from '@apollo/client';
import { AlertContext } from '@/context/alert-context';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn(), useApolloClient: vi.fn() };
});

import TeamPicker from '../TeamPicker';
import { JOIN_PROJECT_TEAM, LEAVE_PROJECT_TEAM } from '@/graphql/Teams';

const join = vi.fn();
const leave = vi.fn();
const form = vi.fn();
const team = { id: '1', status: 'WAITING', members: [{ studentId: '5', firstName: 'Tessi', lastName: 'Testaaja', groupName: 'TVT25' }] };

const renderPicker = (myTeamId: string | null, onStarted = vi.fn()) => {
  vi.mocked(useQuery).mockReturnValue({ loading: false, data: { projectTeams: { success: true, message: null, groupMin: 2, groupMax: 3, myTeamId, teams: [team] } } } as never);
  render(
    <AlertContext.Provider value={{ alerts: [], addAlert: vi.fn(), removeAlert: vi.fn() }}>
      <TeamPicker projectId={9} onStarted={onStarted} />
    </AlertContext.Provider>,
  );
  return onStarted;
};

describe('TeamPicker (group work, #79)', () => {
  beforeEach(() => {
    join.mockReset(); leave.mockReset(); form.mockReset();
    vi.mocked(useMutation).mockImplementation(mutation => [mutation === JOIN_PROJECT_TEAM ? join : mutation === LEAVE_PROJECT_TEAM ? leave : form, { loading: false }] as never);
    vi.mocked(useApolloClient).mockReturnValue({ refetchQueries: vi.fn() } as never);
  });

  it('lists the teams waiting for a team mate; joining starts the work', async () => {
    join.mockResolvedValue({ data: { joinProjectTeam: { success: true, team: { ...team, status: 'STARTED' } } } });
    const onStarted = renderPicker(null);
    expect(screen.getByText('Tessi Testaaja')).toBeInTheDocument();
    expect(screen.getByText(/Odottaa tiimikaveria \(1\/2\) · TVT25/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Liity' }));
    expect(join).toHaveBeenCalledWith({ variables: { projectId: '9', teamId: '1' } });
    expect(onStarted).toHaveBeenCalled();
  });

  it('forming a team waits for a team mate, and a waiting team can be left', async () => {
    form.mockResolvedValue({ data: { formProjectTeam: { success: true, team } } });
    const onStarted = renderPicker(null);
    await userEvent.click(screen.getByRole('button', { name: /Perusta ryhmä/ }));
    expect(form).toHaveBeenCalledWith({ variables: { projectId: '9' } });
    expect(onStarted).not.toHaveBeenCalled();
  });

  it('shows the student\'s own waiting team and leaving it', async () => {
    leave.mockResolvedValue({ data: { leaveProjectTeam: { success: true } } });
    renderPicker('1');
    expect(screen.getByText(/Ryhmäsi odottaa tiimikaveria \(1\/2\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Poistu ryhmästä' }));
    expect(leave).toHaveBeenCalledWith({ variables: { projectId: '9', teamId: '1' } });
  });
});
