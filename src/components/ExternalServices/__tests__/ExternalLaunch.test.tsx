// /launch/:slug: gets a launch link from OSSI and goes to the service; tells when it cannot.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useMutation } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn() };
});

import ExternalLaunch from '../ExternalLaunch';

const launch = vi.fn();
const show = (go: (url: string) => void) => render(
  <MemoryRouter initialEntries={['/launch/tvp-simulaattori']}>
    <Routes><Route path="/launch/:slug" element={<ExternalLaunch go={go} />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  launch.mockReset();
  vi.mocked(useMutation).mockReturnValue([launch, { loading: false }] as never);
});

describe('ExternalLaunch', () => {
  it('goes to the launch link of the service once', async () => {
    launch.mockResolvedValue({ data: { launchExternalService: { success: true, message: null, url: 'http://10.0.0.1:8787/#/ossi?launch=abc' } } });
    const go = vi.fn();
    show(go);
    await waitFor(() => expect(go).toHaveBeenCalledWith('http://10.0.0.1:8787/#/ossi?launch=abc'));
    expect(launch).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledWith({ variables: { slug: 'tvp-simulaattori' } });
  });

  it('tells why it cannot open, and tries again', async () => {
    launch.mockResolvedValueOnce({ data: { launchExternalService: { success: false, message: 'Palvelua ei löytynyt tai se ei ole käytössäsi.', url: null } } });
    const go = vi.fn();
    const user = userEvent.setup();
    show(go);
    expect(await screen.findByRole('alert')).toHaveTextContent('Palvelua ei löytynyt');
    launch.mockResolvedValueOnce({ data: { launchExternalService: { success: true, message: null, url: 'http://x/#/ossi?launch=b' } } });
    await user.click(screen.getByRole('button', { name: 'Yritä uudelleen' }));
    await waitFor(() => expect(go).toHaveBeenCalledWith('http://x/#/ossi?launch=b'));
  });
});
