import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});

import StudentList from '../StudentList';

const students = [
  { id: '20', firstName: 'Tessi', lastName: 'Testaaja', groupId: 'Demo26V', studyingQualificationTitle: { id: '1', name: 'Ohjelmistokehittäjä' }, advisor: { id: '7', firstName: 'Olli', lastName: 'Ohjaaja' } },
  { id: '12', firstName: 'Hoks', lastName: 'Testi', groupId: 'TVT25', studyingQualificationTitle: { id: '2', name: 'Tieto- ja viestintätekniikan asentaja' }, advisor: null },
];

describe('StudentList', () => {
  // The search is remembered in the browser tab.
  beforeEach(() => sessionStorage.clear());

  it('searches by the name, the group and the tutkintonimike, and shows no ids', async () => {
    vi.mocked(useQuery).mockReturnValue({ data: { students: { students } }, loading: false } as never);
    render(<MemoryRouter><StudentList /></MemoryRouter>);
    expect(screen.queryByText('ID#')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tessi Testaaja' })).toHaveAttribute('href', '/teacherdashboard/students/20');

    const search = screen.getByPlaceholderText('Hae nimi, ryhmä, nimike, ohjaaja...');
    await userEvent.type(search, 'tvt25');
    expect(screen.queryByText('Tessi Testaaja')).not.toBeInTheDocument();
    expect(screen.getByText('Hoks Testi')).toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, 'ohjelmisto');
    expect(screen.getByText('Tessi Testaaja')).toBeInTheDocument();
    expect(screen.queryByText('Hoks Testi')).not.toBeInTheDocument();
  });

  it('marks a student without a vastuuohjaaja and shows only them when asked', async () => {
    vi.mocked(useQuery).mockReturnValue({ data: { students: { students } }, loading: false } as never);
    render(<MemoryRouter><StudentList /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('1 opiskelijalla ei ole vastuuohjaajaa.');
    expect(within(screen.getByRole('link', { name: 'Tessi Testaaja' }).closest('tr')!).getByText('Olli Ohjaaja')).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: 'Hoks Testi' }).closest('tr')!).getAllByText('Ei vastuuohjaajaa').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Aseta ryhmälle' })).toHaveAttribute('href', '/teacherdashboard/advisees');

    await userEvent.click(screen.getByRole('button', { name: 'Näytä vain nämä' }));
    expect(screen.queryByText('Tessi Testaaja')).not.toBeInTheDocument();
    expect(screen.getByText('Hoks Testi')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Näytä kaikki' }));
    expect(screen.getByText('Tessi Testaaja')).toBeInTheDocument();
  });

  it('shows no notice when every student has a vastuuohjaaja', () => {
    vi.mocked(useQuery).mockReturnValue({ data: { students: { students: [students[0]] } }, loading: false } as never);
    render(<MemoryRouter><StudentList /></MemoryRouter>);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('Ei vastuuohjaajaa')).not.toBeInTheDocument();
  });
});
