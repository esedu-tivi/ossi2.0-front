import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMutation, useQuery } from '@apollo/client';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return {
    ...actual,
    useQuery: vi.fn(),
    useMutation: vi.fn(),
  };
});

vi.mock('../../../context/use-alerts', () => ({
  useAlerts: vi.fn(),
}));

vi.mock('../../../hooks/useConfirmDialog', () => ({
  useConfirmDialog: vi.fn(),
}));

vi.mock('../../../components/InternshipForm', () => ({
  default: ({
    formSubmitHandler,
  }: {
    formSubmitHandler: (event: React.FormEvent<HTMLFormElement>) => void;
  }) => (
    <form onSubmit={formSubmitHandler}>
      <button type="submit">Mock submit</button>
    </form>
  ),
}));

import { useAlerts } from '../../../context/use-alerts';
import { useConfirmDialog } from '../../../hooks/useConfirmDialog';
import Internships from '../Internships';

// The teacher is an admin: all actions are shown (issue #57).
vi.mock('@/hooks/useTeacherRole', () => ({
  useTeacherRole: () => ({ role: 'ADMIN', loading: false, isAdmin: true, canReview: true, isPending: false }),
  ROLE_LABEL: { ADMIN: 'Pääkäyttäjä', TEACHER: 'Opettaja', COUNSELOR: 'Opo', PENDING: 'Odottaa hyväksyntää' },
}));
vi.mock('@/hooks/usePendingStaffCount', () => ({ usePendingStaffCount: () => 0 }));

const student = {
  id: 2,
  firstName: 'Opiskelija',
  lastName: 'Testinen',
  groupId: 'TK24',
  studyingQualificationTitle: { name: 'Tietojenkäsittely' },
  studyingQualification: { name: 'Datanomi' },
};

const internshipsData = {
  internships: {
    internships: [
      {
        id: '1',
        info: 'Harjoittelun lisätieto',
        startDate: '2025-01-10',
        endDate: '2025-02-10',
        workplace: {
          id: '10',
          name: 'Yritys Oy',
          jobSupervisor: {
            id: '77',
            firstName: 'Matti',
            lastName: 'Meikäläinen',
            email: 'matti@yritys.fi',
            phoneNumber: '0401234567',
          },
        },
        teacher: {
          id: '1',
          firstName: 'Opettaja',
          lastName: 'Testinen',
        },
        qualificationUnit: {
          id: '100',
          name: 'Tutkinnonosa 1',
        },
      },
    ],
  },
};

describe('Internships', () => {
  const addAlert = vi.fn();
  const confirm = vi.fn();
  const createInternship = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAlerts).mockReturnValue({
      addAlert,
    } as never);

    vi.mocked(useConfirmDialog).mockReturnValue({
      confirm,
      ConfirmDialog: () => <div />,
    });

    vi.mocked(useQuery).mockReturnValue({
      loading: false,
      data: internshipsData,
      error: undefined,
    } as never);

    vi.mocked(useMutation).mockReturnValue([createInternship, { data: undefined, error: undefined, loading: false }] as never);
  });

  it('lists the internships with a link to each one\'s page and no other row actions', async () => {
    render(<MemoryRouter><Internships student={student as never} /></MemoryRouter>);

    expect(await screen.findByText('Matti Meikäläinen')).toBeInTheDocument();
    expect(screen.getByText('Tutkinnonosa 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yritys Oy' })).toHaveAttribute('href', '/teacherdashboard/students/2/internships/1');
    expect(screen.getAllByRole('button', { name: 'Avaa' }).length).toBeGreaterThan(0);
    for (const name of [/Muokkaa/, /Poista/, /Tiedot/, /Työpäiväkirja/, /Lähetä linkki/]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('blocks invalid create submit and shows validation alert', async () => {
    const user = userEvent.setup();

    render(<MemoryRouter><Internships student={student as never} /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: /Lisää harjoittelujakso/i }));
    await user.click(screen.getByRole('button', { name: /Mock submit/i }));

    await waitFor(() => {
      expect(addAlert).toHaveBeenCalledWith(
        'Täytä pakolliset kentät (tutkinnonosa, työpaikka, työpaikkaohjaaja, aloitus- ja lopetusaika).',
        'error',
        true
      );
    });
    expect(createInternship).not.toHaveBeenCalled();
  });
});
