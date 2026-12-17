import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});
vi.mock('@/hooks/useTeacherRole', () => ({ useTeacherRole: () => ({ canReview: false, isAdmin: true }) }));
vi.mock('@/hooks/usePendingStaffCount', () => ({ usePendingStaffCount: () => 0 }));

import { NotificationPanel } from '../notification-panel';
import { GET_NOTIFICATIONS } from '@/graphql/GetNotifications';

const notifications = [
  { __typename: 'NewUserNotification', id: 'a', hasBeenRead: false, time: '2026-12-04T08:00:00Z', userId: '27', scope: 'TEACHER', name: 'Uusi Opettaja', email: 'uusi.opettaja@esedu.fi', groupName: null, message: 'Uusi henkilökunnan jäsen kirjautui ensimmäisen kerran: Uusi Opettaja. Odottaa hyväksyntää.' },
  { __typename: 'NewUserNotification', id: 'b', hasBeenRead: true, time: '2026-12-04T07:00:00Z', userId: '28', scope: 'STUDENT', name: 'Uusi Opiskelija', email: 'uusi@esedulainen.fi', groupName: 'TVT25', message: 'Uusi opiskelija kirjautui ensimmäisen kerran: Uusi Opiskelija (TVT25)' },
];

describe('NotificationPanel: new users (for admins)', () => {
  beforeEach(() => {
    vi.mocked(useQuery).mockImplementation(query => ({
      data: query === GET_NOTIFICATIONS ? { notifications: { notifications } } : undefined, refetch: vi.fn(),
    }) as never);
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockResolvedValue({}), { loading: false }] as never);
  });

  it('tells of a new staff member and a new student, and opens the right page', async () => {
    render(<MemoryRouter><NotificationPanel open onClose={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText('Uusi henkilökunnan jäsen')).toBeInTheDocument();
    expect(screen.getByText('Uusi Opiskelija, TVT25')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Uusi henkilökunnan jäsen'));
    expect(screen.getByText(/Odottaa hyväksyntää\. \(uusi\.opettaja@esedu\.fi\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Avaa Käyttäjät/ })).toHaveAttribute('href', '/users');

    await userEvent.click(screen.getByText('Uusi opiskelija'));
    expect(screen.getByRole('link', { name: /Avaa opiskelijan sivu/ })).toHaveAttribute('href', '/teacherdashboard/students/28');
  });
});

describe('NotificationPanel: a comment on the internship diary (for students)', () => {
  const diaryNotifications = [{
    __typename: 'DiaryCommentNotification', id: 'c', hasBeenRead: false, time: '2026-12-08T09:00:00Z',
    internshipId: '5', entryId: '9', entryDate: '2026-12-07T06:00:00Z', supervisorName: 'Maija Ohjaaja', workplaceName: 'Yritys Oy',
    message: 'Työpaikkaohjaaja Maija Ohjaaja kommentoi työpäivääsi 7.12.2026.',
  }];

  beforeEach(() => {
    vi.mocked(useQuery).mockImplementation(query => ({
      data: query === GET_NOTIFICATIONS ? { notifications: { notifications: diaryNotifications } } : undefined, refetch: vi.fn(),
    }) as never);
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockResolvedValue({}), { loading: false }] as never);
  });

  it('tells who commented and opens the diary', async () => {
    render(<MemoryRouter><NotificationPanel open onClose={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText('Uusi kommentti työpäiväkirjaan')).toBeInTheDocument();
    expect(screen.getByText('Maija Ohjaaja – Yritys Oy')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Uusi kommentti työpäiväkirjaan'));
    expect(screen.getByText('Työpaikkaohjaaja Maija Ohjaaja kommentoi työpäivääsi 7.12.2026.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Avaa työpäiväkirja/ })).toHaveAttribute('href', '/studentdashboard/internships/5');
  });
});

describe('NotificationPanel: a change of a followed unit or theme (for teachers)', () => {
  const curriculumNotifications = [
    { __typename: 'CurriculumUpdateNotification', id: 'd', hasBeenRead: false, time: '2026-12-09T09:00:00Z', partId: '12', unitId: '3', projectId: null, message: 'Teemaa "OHJ1" muokattiin: lisättiin projekti "Laskin".' },
    { __typename: 'CurriculumUpdateNotification', id: 'e', hasBeenRead: false, time: '2026-12-09T08:00:00Z', partId: null, unitId: '3', projectId: null, message: 'Tutkinnonosan "Ohjelmointi" teemojen järjestys muuttui.' },
  ];

  beforeEach(() => {
    vi.mocked(useQuery).mockImplementation(query => ({
      data: query === GET_NOTIFICATIONS ? { notifications: { notifications: curriculumNotifications } } : undefined, refetch: vi.fn(),
    }) as never);
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockResolvedValue({}), { loading: false }] as never);
  });

  it('tells what changed and opens the theme, or the themes of a unit', async () => {
    render(<MemoryRouter><NotificationPanel open onClose={vi.fn()} /></MemoryRouter>);
    await userEvent.click(screen.getByText('Muutos seuraamassasi teemassa'));
    expect(screen.getAllByText('Teemaa "OHJ1" muokattiin: lisättiin projekti "Laskin".').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Avaa teema/ })).toHaveAttribute('href', '/qualificationunitparts/12');

    await userEvent.click(screen.getByText('Muutos seuraamassasi tutkinnonosassa'));
    expect(screen.getByRole('link', { name: /Avaa teemat/ })).toHaveAttribute('href', '/qualificationunitparts');
  });
});

describe('NotificationPanel: an advisee needs attention (for the vastuuohjaaja)', () => {
  const advisorNotifications = [
    { __typename: 'AdvisorAlertNotification', id: 'f', hasBeenRead: false, time: '2026-12-10T06:00:00Z', studentId: '42', studentName: 'Paavo Poissa', groupName: 'TVT25', alertKind: 'INACTIVE', days: 21, message: 'Paavo Poissa (TVT25) ei ole kirjautunut OSSIin 21 päivään.' },
    { __typename: 'AdvisorAlertNotification', id: 'g', hasBeenRead: false, time: '2026-12-10T05:00:00Z', studentId: '43', studentName: 'Hilla Hoks', groupName: 'TVT25', alertKind: 'HOKS_DUE', days: 185, message: 'Hilla Hoks (TVT25): HOKS-keskustelusta on 185 päivää.' },
  ];

  beforeEach(() => {
    vi.mocked(useQuery).mockImplementation(query => ({
      data: query === GET_NOTIFICATIONS ? { notifications: { notifications: advisorNotifications } } : undefined, refetch: vi.fn(),
    }) as never);
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockResolvedValue({}), { loading: false }] as never);
  });

  it('tells of an absence and a due HOKS discussion, and opens the student', async () => {
    render(<MemoryRouter><NotificationPanel open onClose={vi.fn()} /></MemoryRouter>);
    await userEvent.click(screen.getByText('Ohjattava ei ole kirjautunut'));
    expect(screen.getAllByText('Paavo Poissa (TVT25) ei ole kirjautunut OSSIin 21 päivään.').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link').some(l => l.getAttribute('href') === '/teacherdashboard/students/42')).toBe(true);

    await userEvent.click(screen.getByText('HOKS-keskustelu on ajankohtainen'));
    expect(screen.getAllByRole('link').some(l => l.getAttribute('href') === '/teacherdashboard/students/43')).toBe(true);
  });
});

describe('NotificationPanel: feedback', () => {
  const feedback = [
    { __typename: 'FeedbackNotification', id: 'f1', hasBeenRead: false, time: '2026-12-17T09:00:00Z', event: 'NEW', feedbackId: '4', feedbackKind: 'BUG', message: 'Bugi: Tallennus ei toimi', issueUrl: null },
    { __typename: 'FeedbackNotification', id: 'f2', hasBeenRead: false, time: '2026-12-17T08:00:00Z', event: 'HANDLED', feedbackId: '3', feedbackKind: 'IDEA', message: 'Palautteestasi "Tumma teema" tehtiin kehitystehtävä #77.', issueUrl: 'https://github.com/esedu-tivi/ossi2.0-front/issues/77' },
    { __typename: 'FeedbackNotification', id: 'f3', hasBeenRead: false, time: '2026-12-17T07:00:00Z', event: 'HANDLED', feedbackId: '2', feedbackKind: 'OTHER', message: 'Palautteesi "Kiitos" on käsitelty. Kiitos!', issueUrl: null },
  ];

  beforeEach(() => {
    vi.mocked(useQuery).mockImplementation(query => ({
      data: query === GET_NOTIFICATIONS ? { notifications: { notifications: feedback } } : undefined, refetch: vi.fn(),
    }) as never);
    vi.mocked(useMutation).mockReturnValue([vi.fn().mockResolvedValue({}), { loading: false }] as never);
  });

  it('tells an admin of new feedback and the sender what came of theirs', async () => {
    render(<MemoryRouter><NotificationPanel open onClose={vi.fn()} /></MemoryRouter>);

    await userEvent.click(screen.getByText('Uusi bugiraportti'));
    expect(screen.getByRole('link', { name: /Avaa palautteet/ })).toHaveAttribute('href', '/feedback');

    await userEvent.click(screen.getByText('Palautteestasi tehtiin kehitystehtävä'));
    const issue = screen.getByRole('link', { name: /Avaa kehitystehtävä GitHubissa/ });
    expect(issue).toHaveAttribute('href', 'https://github.com/esedu-tivi/ossi2.0-front/issues/77');
    expect(issue).toHaveAttribute('target', '_blank');

    await userEvent.click(screen.getByText('Palautteesi on käsitelty'));
    expect(screen.queryByRole('link', { name: /Avaa/ })).not.toBeInTheDocument();
  });
});
