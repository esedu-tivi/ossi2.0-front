// Ylläpito > Ulkoiset palvelut: an admin adds a service and gives its maker the setup instructions.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn() };
});
const addAlert = vi.fn();
vi.mock('@/context/use-alerts', () => ({ useAlerts: () => ({ addAlert }) }));

import ExternalServicesPage, { slugify } from '../ExternalServicesPage';

const setup = {
  issuer: 'ossi', algorithm: 'ES256', jwksUrl: 'https://ossi.example.fi/api/external/jwks.json', ossiUrl: 'https://ossi.example.fi',
  publicKeyPem: '-----BEGIN PUBLIC KEY-----\nABC\n-----END PUBLIC KEY-----\n', publicJwk: '{"kty":"EC","crv":"P-256","x":"a","y":"b","kid":"k1","alg":"ES256","use":"sig"}',
};
const tvp = {
  id: '1', slug: 'tvp-simulaattori', name: 'TVP-simulaattori', description: 'Verkkosimulaattori', launchUrl: 'http://10.36.64.64:8787/#/ossi?launch={token}',
  forStudents: true, forStaff: true, icon: 'network', enabled: true, updatedAt: null, updatedBy: null, __typename: 'ExternalService',
};
const mutate = vi.fn();

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
  vi.mocked(useQuery).mockReturnValue({ loading: false, data: {
    allExternalServices: { success: true, message: null, services: [tvp] },
    externalServiceSetup: { success: true, setup },
  } } as never);
});

describe('ExternalServicesPage', () => {
  it('makes a tunniste from the name', () => {
    expect(slugify('TVP-simulaattori')).toBe('tvp-simulaattori');
    expect(slugify('  Ä-ö Testi!! ')).toBe('a-o-testi');
  });

  it('lists the services with the address of the login button', () => {
    render(<ExternalServicesPage />);
    expect(screen.getByText('TVP-simulaattori')).toBeInTheDocument();
    expect(screen.getByText('https://ossi.example.fi/launch/tvp-simulaattori')).toBeInTheDocument();
    expect(screen.getByText(/Opiskelijat ja henkilökunta/)).toBeInTheDocument();
  });

  it('adds a service, the tunniste from the name', async () => {
    mutate.mockResolvedValue({ data: { addExternalService: { success: true } } });
    const user = userEvent.setup();
    render(<ExternalServicesPage />);
    await user.click(screen.getByRole('button', { name: /Uusi palvelu/ }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Nimi'), 'Koodikoulu');
    expect(within(dialog).getByLabelText('Tunniste')).toHaveValue('koodikoulu');
    expect(within(dialog).getByRole('button', { name: 'Tallenna' })).toBeDisabled();
    await user.click(within(dialog).getByLabelText('Palvelun osoite'));
    await user.paste('https://koodi.example.fi/login?ossi={token}');
    await user.click(within(dialog).getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { service: {
      slug: 'koodikoulu', name: 'Koodikoulu', description: null, launchUrl: 'https://koodi.example.fi/login?ossi={token}',
      forStudents: true, forStaff: true, icon: 'globe', enabled: true,
    } } });
    expect(addAlert).toHaveBeenCalledWith('Koodikoulu tallennettu.', 'success');
  });

  it('edits a service, sending only the form fields', async () => {
    mutate.mockResolvedValue({ data: { updateExternalService: { success: true } } });
    const user = userEvent.setup();
    render(<ExternalServicesPage />);
    await user.click(screen.getByRole('button', { name: 'Muokkaa: TVP-simulaattori' }));
    const dialog = screen.getByRole('dialog');
    const url = within(dialog).getByLabelText('Palvelun osoite');
    await user.clear(url);
    await user.click(url);
    await user.paste('http://localhost:8787/#/ossi?launch={token}');
    await user.click(within(dialog).getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { id: '1', service: {
      slug: 'tvp-simulaattori', name: 'TVP-simulaattori', description: 'Verkkosimulaattori', launchUrl: 'http://localhost:8787/#/ossi?launch={token}',
      forStudents: true, forStaff: true, icon: 'network', enabled: true,
    } } });
  });

  it('shows the setup instructions with the public key and the service\'s tunniste in the example code', async () => {
    const user = userEvent.setup();
    render(<ExternalServicesPage />);
    await user.click(screen.getByRole('button', { name: /Asennusohje/ }));
    const dialog = screen.getByRole('dialog', { name: 'Asennusohje: TVP-simulaattori' });
    expect(within(dialog).getByText(setup.publicJwk)).toBeInTheDocument();
    expect(dialog).toHaveTextContent("audience: 'tvp-simulaattori'");
    expect(dialog).toHaveTextContent(`OSSI_PUBLIC_KEY='${setup.publicJwk}'`);
    expect(dialog).toHaveTextContent('OSSI_SERVICE_ID=tvp-simulaattori');
    expect(dialog).toHaveTextContent('https://ossi.example.fi/launch/tvp-simulaattori');
  });
});
