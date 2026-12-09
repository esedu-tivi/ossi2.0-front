import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { AlertContext } from '@/context/alert-context';

vi.mock('@apollo/client', async () => {
  const actual = await vi.importActual('@apollo/client');
  return { ...actual, useMutation: vi.fn(), useQuery: vi.fn(() => ({ data: undefined })) };
});

import UnitDetails from '../UnitDetails';
import type { Acknowledgement, CompetenceObservation } from '../UnitCompetences';

vi.mocked(useMutation).mockReturnValue([vi.fn(), { loading: false }] as never);

const unit = {
  id: 1,
  name: 'Ohjelmointi',
  scope: 25,
  competenceRequirementGroups: [{
    id: 1,
    title: 'Opiskelija ohjelmoi',
    requirements: [
      { id: 11, description: 'suunnittelee ohjelman' },
      { id: 12, description: 'testaa ohjelman' },
      { id: 13, description: 'dokumentoi ohjelman' },
    ],
  }],
  parts: [{
    id: 5,
    name: 'Teema 1',
    projects: [
      { id: 100, name: 'Laskin', competenceRequirements: [{ id: 11, description: 'suunnittelee ohjelman' }, { id: 12, description: 'testaa ohjelman' }] },
      { id: 101, name: 'Muistipeli', competenceRequirements: [] },
    ],
  }],
};

const acknowledged = (id: number): Acknowledgement => ({
  competenceRequirementId: String(id), method: 'RECOGNITION', description: 'Aiemmin', project: null, internship: null,
  unitCompletionId: null, acknowledgedBy: null, acknowledgedAt: '2026-12-01T10:00:00Z',
});

const observation = (id: number, demonstrated: boolean, comment: string | null = null): CompetenceObservation => ({
  competenceRequirementId: String(id), internshipId: '6', demonstrated, comment,
  author: { id: '7', firstName: 'Maija', lastName: 'Ohjaaja' }, workplaceName: 'Yritys Oy', updatedAt: '2026-12-08T10:00:00Z',
});

const renderUnit = (canAcknowledge: boolean, observations?: Map<string, CompetenceObservation[]>) => render(
  <AlertContext.Provider value={{ alerts: [], addAlert: vi.fn(), removeAlert: vi.fn() }}>
    <MemoryRouter>
      <UnitDetails
        studentId="20"
        unit={unit}
        statusByProject={new Map([['100', 'WORKING']])}
        acknowledgements={new Map([['11', acknowledged(11)]])}
        observations={observations}
        canAcknowledge={canAcknowledge}
      />
    </MemoryRouter>
  </AlertContext.Provider>,
);

describe('UnitDetails', () => {
  it('a student starts on the path, where projects tell their osaamiset and no gaps show', () => {
    renderUnit(false);
    expect(screen.getByRole('tab', { name: /Polku/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('osaamiset 1/2')).toBeInTheDocument();
    expect(screen.queryByText('Ei osaamisia')).not.toBeInTheDocument();
  });

  it('a teacher sees a project without osaamiset as a gap', async () => {
    renderUnit(true);
    await userEvent.click(screen.getByRole('tab', { name: /Polku/ }));
    const project = screen.getByText('Muistipeli').closest('li')!;
    expect(within(project).getByText('Ei osaamisia')).toBeInTheDocument();
  });

  it('a teacher starts on osaamiset, which tell where they are gained', () => {
    renderUnit(true);
    expect(screen.getByRole('tab', { name: 'Osaamiset' })).toHaveAttribute('aria-selected', 'true');
    const testing = screen.getByText('testaa ohjelman').closest('li')!;
    expect(within(testing).getByText(/Hankitaan:/)).toHaveTextContent('Hankitaan: Laskin (työn alla)');
    const documenting = screen.getByText('dokumentoi ohjelman').closest('li')!;
    expect(within(documenting).getByText(/Ei projektia/)).toBeInTheDocument();
    // An acknowledged one does not tell where it is gained.
    const planning = screen.getByText('suunnittelee ohjelman').closest('li')!;
    expect(within(planning).queryByText(/Hankitaan/)).not.toBeInTheDocument();
  });

  const observed = () => new Map([
    ['11', [observation(11, true)]],
    ['12', [observation(12, true, '<p>Testaa <strong>huolellisesti</strong>.</p>')]],
    ['13', [observation(13, false, '<p>Harjoitellaan vielä.</p>')]],
  ]);

  it('shows the job supervisor\'s observations with the osaamiset, to a student too', async () => {
    renderUnit(false, observed());
    await userEvent.click(screen.getByRole('tab', { name: 'Osaamiset' }));
    const testing = screen.getByText('testaa ohjelman').closest('li')!;
    expect(within(testing).getByText(/Työpaikkaohjaaja Maija Ohjaaja \(Yritys Oy\): osoitettu työpaikalla/)).toBeInTheDocument();
    expect(within(testing).getByText('huolellisesti').tagName).toBe('STRONG');
    const documenting = screen.getByText('dokumentoi ohjelman').closest('li')!;
    expect(within(documenting).getByText(/: kommentti/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Valitse ohjaajan merkitsemät/ })).not.toBeInTheDocument();
  });

  it('a teacher chooses the marked osaamiset not yet acknowledged and acknowledges them for the internship', async () => {
    renderUnit(true, observed());
    const user = userEvent.setup();
    // 11 is acknowledged already and 13 only commented: only 12 is chosen.
    await user.click(screen.getByRole('button', { name: 'Valitse ohjaajan merkitsemät (1)' }));
    expect(screen.getByText('1 valittu')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Valitse: testaa ohjelman' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Valitse: dokumentoi ohjelman' })).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Kuittaa valitut' }));
    const dialog = await screen.findByRole('dialog');
    // The method is the workplace: the dialog asks for the internship.
    expect(within(dialog).getByText('Harjoittelujakso')).toBeInTheDocument();
  });
});
