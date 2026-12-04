import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';
import { AlertContext } from '@/context/alert-context';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});

import ExternalTaskPanel from '../ExternalTaskPanel';

const createKey = vi.fn();
const results = [
  { id: '2', createdAt: '2026-12-04T10:00:00Z', studentEmail: 'tessi@esedulainen.fi', studentName: 'Tessi Testaaja', passed: true, score: 100, details: '5/5 testiä', url: 'https://github.com/x/actions/runs/1', error: null },
  { id: '1', createdAt: '2026-12-04T09:00:00Z', studentEmail: 'ei.ole@esedulainen.fi', studentName: null, passed: true, score: null, details: null, url: null, error: 'Opiskelijaa ei löytynyt sähköpostilla.' },
];

const renderPanel = (keyHint: string | null, canManageKey = true) => {
  vi.mocked(useQuery).mockReturnValue({ data: { externalResults: { keyHint, keyCreatedAt: keyHint ? '2026-12-04T08:00:00Z' : null, results } } } as never);
  render(
    <AlertContext.Provider value={{ alerts: [], addAlert: vi.fn(), removeAlert: vi.fn() }}>
      <ExternalTaskPanel projectId="7" canManageKey={canManageKey} />
    </AlertContext.Provider>,
  );
};

describe('ExternalTaskPanel (#80)', () => {
  beforeEach(() => {
    createKey.mockReset();
    vi.mocked(useMutation).mockReturnValue([createKey, { loading: false }] as never);
  });

  it('creates a key and shows it once, in the example too', async () => {
    createKey.mockResolvedValue({ data: { createExternalKey: { success: true, key: 'ossi_uusiavain1234', hint: '1234' } } });
    renderPanel(null);
    expect(screen.getByText(/Avainta ei ole vielä luotu/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Luo avain' }));
    expect(createKey).toHaveBeenCalledWith({ variables: { projectId: '7' } });
    expect(screen.getByText('ossi_uusiavain1234')).toBeInTheDocument();
    expect(screen.getByText(/se näytetään vain kerran/)).toBeInTheDocument();
    expect(screen.getByText(/Bearer ossi_uusiavain1234/)).toBeInTheDocument();
  });

  it('shows the key\'s end and the results, refused ones with the reason; only an admin manages the key', () => {
    renderPanel('8G_P', false);
    expect(screen.getByText('…8G_P')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /avain/i })).not.toBeInTheDocument();
    expect(screen.getByText('Tessi Testaaja')).toBeInTheDocument();
    expect(screen.getByText('Läpi · 100')).toBeInTheDocument();
    expect(screen.getByText('Opiskelijaa ei löytynyt sähköpostilla.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tarkistuksen tiedot' })).toHaveAttribute('href', 'https://github.com/x/actions/runs/1');
  });
});
