import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn() };
});

import StudentList from '../StudentList';

const students = [
  { id: '20', firstName: 'Tessi', lastName: 'Testaaja', groupId: 'Demo26V', studyingQualificationTitle: { id: '1', name: 'Ohjelmistokehittäjä' } },
  { id: '12', firstName: 'Hoks', lastName: 'Testi', groupId: 'TVT25', studyingQualificationTitle: { id: '2', name: 'Tieto- ja viestintätekniikan asentaja' } },
];

describe('StudentList', () => {
  it('searches by the name, the group and the tutkintonimike, and shows no ids', async () => {
    vi.mocked(useQuery).mockReturnValue({ data: { students: { students } }, loading: false } as never);
    render(<MemoryRouter><StudentList /></MemoryRouter>);
    expect(screen.queryByText('ID#')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tessi Testaaja' })).toHaveAttribute('href', '/teacherdashboard/students/20');

    const search = screen.getByPlaceholderText('Hae nimi, ryhmä, nimike...');
    await userEvent.type(search, 'tvt25');
    expect(screen.queryByText('Tessi Testaaja')).not.toBeInTheDocument();
    expect(screen.getByText('Hoks Testi')).toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, 'ohjelmisto');
    expect(screen.getByText('Tessi Testaaja')).toBeInTheDocument();
    expect(screen.queryByText('Hoks Testi')).not.toBeInTheDocument();
  });
});
