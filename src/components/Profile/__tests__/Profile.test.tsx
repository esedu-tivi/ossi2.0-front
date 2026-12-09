// Profiles: the card others see, the own profile's form by role, and the students' list of teachers.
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
vi.mock('@/components/common/plate-editor', () => ({
  default: ({ label, value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) => (
    <label>{label}<textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} /></label>
  ),
}));

import ProfileCard from '../ProfileCard';
import OwnProfile from '@/components/Routes/OwnProfile';
import StudentTeachers from '@/components/Routes/studentDashboard/StudentTeachers';
import type { UserProfile } from '../profile-types';

const empty = { about: null, contactInfo: null, phone: null, bookingUrl: null, githubUrl: null, websiteUrl: null, updatedAt: null, groupName: null, teacherRole: null };
const teacher: UserProfile = {
  ...empty, userId: '3', firstName: 'Olli', lastName: 'Opettaja', email: 'olli@example.fi', scope: 'TEACHER', teacherRole: 'TEACHER',
  contactInfo: 'B201', phone: '+358 (0)40 123 4567', bookingUrl: 'https://outlook.office.com/book/olli', about: '<p>Opetan ohjelmointia</p>', updatedAt: '2026-12-09T10:00:00Z',
};
const student: UserProfile = { ...empty, userId: '7', firstName: 'Tessi', lastName: 'Testaaja', email: 'tessi@example.fi', scope: 'STUDENT', groupName: 'TVT25' };

const operation = (doc: { definitions: { name?: { value: string } }[] }) => doc.definitions[0]?.name?.value ?? '';
const mutate = vi.fn();

const mockQueries = (results: Record<string, unknown>) => {
  vi.mocked(useQuery).mockImplementation(((doc: never) => ({ data: results[operation(doc)], loading: false })) as never);
  vi.mocked(useMutation).mockReturnValue([mutate, { loading: false }] as never);
};

beforeEach(() => {
  mutate.mockReset();
  addAlert.mockReset();
});

describe('ProfileCard', () => {
  it('shows a teacher\'s booking link, phone, contact details, links and text', () => {
    render(<MemoryRouter><ProfileCard profile={teacher} /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Olli Opettaja' })).toBeInTheDocument();
    expect(screen.getByText('Opettaja')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Varaa aika/ })).toHaveAttribute('href', 'https://outlook.office.com/book/olli');
    expect(screen.getByRole('link', { name: /olli@example.fi/ })).toHaveAttribute('href', 'mailto:olli@example.fi');
    const phone = screen.getByRole('link', { name: /\+358 \(0\)40 123 4567/ });
    expect(phone).toHaveAttribute('href', 'tel:+358401234567');
    expect(phone).not.toHaveAttribute('target');
    expect(screen.getByText(/B201/)).toBeInTheDocument();
    expect(screen.getByText('Opetan ohjelmointia')).toBeInTheDocument();
  });

  it('tells when nothing is written yet', () => {
    render(<MemoryRouter><ProfileCard profile={student} /></MemoryRouter>);
    expect(screen.getByText('Opiskelija, TVT25')).toBeInTheDocument();
    expect(screen.getByText('Profiilia ei ole vielä täytetty.')).toBeInTheDocument();
  });
});

describe('OwnProfile', () => {
  it('a teacher writes a phone number, contact details and a booking link', async () => {
    mockQueries({ MyId: { me: { user: { id: '3' } } }, Profile: { profile: { success: true, message: null, profile: { ...teacher, phone: null, bookingUrl: null } } } });
    mutate.mockResolvedValue({ data: { updateProfile: { success: true, message: null, profile: teacher } } });
    const user = userEvent.setup();
    render(<MemoryRouter><OwnProfile /></MemoryRouter>);
    expect(screen.getByText('Profiilisi näkyy opiskelijoille ja muille opettajille.')).toBeInTheDocument();
    expect(screen.queryByLabelText('GitHub')).not.toBeInTheDocument();

    expect(screen.getByLabelText('Puhelinnumero')).toHaveAttribute('type', 'tel');
    await user.type(screen.getByLabelText('Puhelinnumero'), '040 123 4567');
    await user.type(screen.getByLabelText('Ajanvarauslinkki'), 'outlook.office.com/book/olli');
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { profile: {
      phone: '040 123 4567', contactInfo: 'B201', bookingUrl: 'outlook.office.com/book/olli', websiteUrl: '', about: '<p>Opetan ohjelmointia</p>',
    } } });
    expect(addAlert).toHaveBeenCalledWith('Profiili tallennettu.', 'success');
  });

  it('a student writes their GitHub, and a refused link is told', async () => {
    mockQueries({ MyId: { me: { user: { id: '7' } } }, Profile: { profile: { success: true, message: null, profile: student } } });
    mutate.mockResolvedValue({ data: { updateProfile: { success: false, message: 'Kotisivu: osoitteen pitää alkaa https:// tai http://.', profile: null } } });
    const user = userEvent.setup();
    render(<MemoryRouter><OwnProfile /></MemoryRouter>);
    expect(screen.getByText('Profiilisi näkevät opettajasi. Muut opiskelijat eivät näe sitä.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Ajanvarauslinkki')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Puhelinnumero')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('GitHub'), 'tessi');
    await user.type(screen.getByLabelText('Kotisivu'), 'ftp://x.fi');
    await user.click(screen.getByRole('button', { name: 'Tallenna' }));
    expect(mutate).toHaveBeenCalledWith({ variables: { profile: { githubUrl: 'tessi', websiteUrl: 'ftp://x.fi', about: '' } } });
    expect(screen.getByRole('alert')).toHaveTextContent('Kotisivu: osoitteen pitää alkaa https:// tai http://.');
  });
});

describe('StudentTeachers', () => {
  it('shows the group\'s teachers first, and searches', async () => {
    const other = { ...teacher, userId: '4', firstName: 'Ville', lastName: 'Vieras', about: null, bookingUrl: null, ownGroup: false };
    mockQueries({ TeacherProfiles: { teacherProfiles: { success: true, message: null, profiles: [{ ...teacher, ownGroup: true }, other] } } });
    const user = userEvent.setup();
    render(<MemoryRouter><StudentTeachers /></MemoryRouter>);
    const own = screen.getByRole('heading', { name: 'Ryhmäsi opettajat' }).parentElement!;
    expect(within(own).getByRole('heading', { name: 'Olli Opettaja' })).toBeInTheDocument();
    expect(within(own).getByRole('link', { name: 'Näytä koko profiili' })).toHaveAttribute('href', '/profiles/3');
    expect(screen.getByRole('heading', { name: 'Muut opettajat' })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Hae opettajaa' }), 'ville');
    expect(screen.queryByRole('heading', { name: 'Olli Opettaja' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ville Vieras' })).toBeInTheDocument();
  });
});
