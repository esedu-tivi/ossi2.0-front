// Job supervisor login (harjoittelujakso): the one-time link, the code login, the session
// check of the front page, and the teacher's actions.
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import MagicLinkVerify from '../MagicLinkVerify';
import SupervisorLogin from '../SupervisorLogin';
import SupervisorHome from '../SupervisorHome';
import { getSupervisorToken, saveSupervisorSession } from '../supervisor-session';
import { useJobSupervisorAccess } from '@/hooks/useJobSupervisorAccess';

const inAWeek = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname}|{(location.state as { notice?: string } | null)?.notice ?? ''}</p>;
}

const renderAt = (path: string, element: React.ReactNode) => render(
  <StrictMode>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auth/magic-link/verify" element={element} />
        <Route path="/tyopaikkaohjaaja" element={path === '/tyopaikkaohjaaja' ? element : <Where />} />
        <Route path="/tyopaikkaohjaaja/kirjaudu" element={path === '/tyopaikkaohjaaja/kirjaudu' ? element : <Where />} />
      </Routes>
    </MemoryRouter>
  </StrictMode>,
);

beforeEach(() => {
  localStorage.clear();
  vi.mocked(useMutation).mockReset();
  vi.mocked(useQuery).mockReset();
  addAlert.mockReset();
});

describe('supervisor session storage', () => {
  it('gives the token only until the session ends', () => {
    saveSupervisorSession('jwt-1', new Date(Date.now() + 1000).toISOString());
    expect(getSupervisorToken()).toBe('jwt-1');
    expect(getSupervisorToken(new Date(Date.now() + 2000))).toBeNull();
  });
});

describe('MagicLinkVerify', () => {
  it('opens the link once, saves the session and goes to the front page', async () => {
    const verify = vi.fn().mockResolvedValue({ data: { verifyMagicLink: { ok: true, jwt: 'jwt-link', expiresAt: inAWeek() } } });
    vi.mocked(useMutation).mockReturnValue([verify, {}] as never);

    renderAt('/auth/magic-link/verify?id=abc&token=secret', <MagicLinkVerify />);

    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/tyopaikkaohjaaja|'));
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledWith({ variables: { id: 'abc', token: 'secret' } });
    expect(getSupervisorToken()).toBe('jwt-link');
  });

  it('tells in Finnish that a used link does not work and offers a code', async () => {
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockRejectedValue(new Error('Link already used')), {}] as never);

    renderAt('/auth/magic-link/verify?id=abc&token=secret', <MagicLinkVerify />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Linkki on jo käytetty');
    expect(screen.getByRole('link', { name: 'Pyydä kirjautumiskoodi' })).toBeInTheDocument();
    expect(getSupervisorToken()).toBeNull();
  });
});

describe('SupervisorLogin', () => {
  it('asks for a code and logs in with it', async () => {
    const requestCode = vi.fn().mockResolvedValue({ data: { requestJobSupervisorCode: { ok: true } } });
    const verifyCode = vi.fn().mockResolvedValue({ data: { verifyJobSupervisorCode: { ok: true, jwt: 'jwt-code', expiresAt: inAWeek() } } });
    vi.mocked(useMutation).mockImplementation(((document: { definitions: { name?: { value: string } }[] }) =>
      [document.definitions[0].name?.value === 'RequestJobSupervisorCode' ? requestCode : verifyCode, { loading: false }]) as never);

    renderAt('/tyopaikkaohjaaja/kirjaudu', <SupervisorLogin />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Sähköposti'), 'ohjaaja@yritys.fi');
    await user.click(screen.getByRole('button', { name: 'Lähetä koodi' }));
    expect(requestCode).toHaveBeenCalledWith({ variables: { email: 'ohjaaja@yritys.fi' } });

    await user.type(await screen.findByLabelText('Koodi'), '123 456');
    await user.click(screen.getByRole('button', { name: 'Kirjaudu' }));

    expect(verifyCode).toHaveBeenCalledWith({ variables: { email: 'ohjaaja@yritys.fi', code: '123456' } });
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/tyopaikkaohjaaja|'));
    expect(getSupervisorToken()).toBe('jwt-code');
  });

  it('shows the error of a wrong code', async () => {
    vi.mocked(useMutation).mockImplementation(((document: { definitions: { name?: { value: string } }[] }) =>
      [document.definitions[0].name?.value === 'RequestJobSupervisorCode'
        ? vi.fn().mockResolvedValue({})
        : vi.fn().mockRejectedValue(new Error('Virheellinen tai vanhentunut koodi.')), { loading: false }]) as never);

    renderAt('/tyopaikkaohjaaja/kirjaudu', <SupervisorLogin />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Sähköposti'), 'ohjaaja@yritys.fi');
    await user.click(screen.getByRole('button', { name: 'Lähetä koodi' }));
    await user.type(await screen.findByLabelText('Koodi'), '000000');
    await user.click(screen.getByRole('button', { name: 'Kirjaudu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Virheellinen tai vanhentunut koodi.');
  });
});

describe('SupervisorHome', () => {
  it('without a session goes to the login', async () => {
    vi.mocked(useQuery).mockReturnValue({ loading: false } as never);
    renderAt('/tyopaikkaohjaaja', <SupervisorHome />);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/tyopaikkaohjaaja/kirjaudu|'));
  });

  it('shows the session', () => {
    saveSupervisorSession('jwt-1', inAWeek());
    vi.mocked(useQuery).mockReturnValue({
      loading: false,
      data: { jobSupervisorSession: { success: true, session: { id: '5', firstName: 'Maija', lastName: 'Ohjaaja', email: 'm@y.fi', expiresAt: '2026-12-15T10:00:00Z' } } },
    } as never);
    renderAt('/tyopaikkaohjaaja', <SupervisorHome />);
    expect(screen.getByText('Hei Maija Ohjaaja')).toBeInTheDocument();
    expect(screen.getByText(/Kirjautumisesi on voimassa 15\.12\.2026/)).toBeInTheDocument();
  });

  it('a session ended on the server clears the token and asks for a new code', async () => {
    saveSupervisorSession('jwt-1', inAWeek());
    vi.mocked(useQuery).mockReturnValue({ loading: false, data: { jobSupervisorSession: { success: false, status: 401 } } } as never);
    renderAt('/tyopaikkaohjaaja', <SupervisorHome />);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/tyopaikkaohjaaja\/kirjaudu\|Kirjautumisesi on päättynyt/));
    expect(getSupervisorToken()).toBeNull();
  });
});

describe('useJobSupervisorAccess', () => {
  const supervisor = { id: '7', firstName: 'Matti', lastName: 'Meikäläinen', email: 'matti@yritys.fi' };

  it('sends the link after confirming, and tells why it was not sent', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce({ data: { requestMagicLink: { ok: true } } })
      .mockResolvedValueOnce({ data: { requestMagicLink: { ok: false, message: 'Työpaikkaohjaajalla ei ole käynnissä olevaa harjoittelujaksoa.' } } });
    vi.mocked(useMutation).mockReturnValue([request, {}] as never);
    const confirm = vi.fn().mockResolvedValue(true);
    const { result } = renderHook(() => useJobSupervisorAccess(confirm));

    await act(() => result.current.sendLink(supervisor));
    expect(request).toHaveBeenCalledWith({ variables: { email: 'matti@yritys.fi' } });
    expect(addAlert).toHaveBeenLastCalledWith('Kirjautumislinkki lähetetty.', 'success');

    await act(() => result.current.sendLink(supervisor));
    expect(addAlert).toHaveBeenLastCalledWith('Työpaikkaohjaajalla ei ole käynnissä olevaa harjoittelujaksoa.', 'error', true);
  });

  it('does nothing when the teacher cancels', async () => {
    const request = vi.fn();
    vi.mocked(useMutation).mockReturnValue([request, {}] as never);
    const { result } = renderHook(() => useJobSupervisorAccess(vi.fn().mockResolvedValue(false)));
    await act(() => result.current.sendLink(supervisor));
    await act(() => result.current.revoke(supervisor));
    expect(request).not.toHaveBeenCalled();
  });

  it('ends the sessions', async () => {
    const revoke = vi.fn().mockResolvedValue({ data: { revokeJobSupervisorAccess: { success: true, revokedSessions: 2 } } });
    vi.mocked(useMutation).mockReturnValue([revoke, {}] as never);
    const { result } = renderHook(() => useJobSupervisorAccess(vi.fn().mockResolvedValue(true)));
    await act(() => result.current.revoke(supervisor));
    expect(revoke).toHaveBeenCalledWith({ variables: { jobSupervisorId: '7' } });
    expect(addAlert).toHaveBeenLastCalledWith('Kirjautumiset katkaistu (2).', 'success');
  });
});
