// "Esikatsele": a theme or a project being edited, as the student will see it.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import StudentPreviewButton from '../StudentPreview';

const open = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Esikatsele' }));
  return screen.getByRole('dialog');
};

describe('StudentPreviewButton', () => {
  it('shows a theme with the unsaved texts as the student sees it', async () => {
    render(<MemoryRouter><StudentPreviewButton kind="theme" data={{
      name: 'TVP 1',
      unitName: 'Tieto- ja viestintätekniikan perustehtävät',
      description: '<p>Opetellaan <strong>verkon</strong> perusteet.</p><div><img src="/images/abc" alt="Verkkokaavio"></div>',
      materials: '<p><a href="https://example.com" target="_blank">Materiaali</a></p>',
      projects: [{ id: '1', name: 'Verkon perusteet' }],
    }} /></MemoryRouter>);
    const dialog = await open();
    expect(within(dialog).getByText('Esikatselu: näin opiskelija näkee teeman')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'TVP 1' })).toBeInTheDocument();
    expect(within(dialog).getByText('Tieto- ja viestintätekniikan perustehtävät')).toBeInTheDocument();
    // Through the same conversion as when saved: formatting, images and links stay.
    expect(within(dialog).getByText('verkon').tagName).toBe('STRONG');
    expect(within(dialog).getByRole('img', { name: 'Verkkokaavio' })).toHaveAttribute('src', '/images/abc');
    expect(within(dialog).getByRole('link', { name: 'Materiaali' })).toHaveAttribute('target', '_blank');
    // The student's button is shown, but leads nowhere.
    const projects = within(dialog).getByText('Verkon perusteet').closest('li')!;
    expect(within(projects).getByRole('button', { name: 'Aloita projekti' })).toBeDisabled();
    expect(within(projects).queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows a project, its themes without links, and an empty description as the student sees it', async () => {
    render(<MemoryRouter><StudentPreviewButton kind="project" data={{
      name: 'Laskin', description: '<p></p>', materials: '', duration: 3,
      themes: [{ id: '10', name: 'OHJ1' }, { id: '11', name: 'OHJ2' }],
    }} /></MemoryRouter>);
    const dialog = await open();
    expect(within(dialog).getByText('Esikatselu: näin opiskelija näkee projektin')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Laskin' })).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Laskin' }).nextElementSibling).toHaveTextContent('OHJ1, OHJ2 · arvioitu kesto 3 päivää');
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Ei kuvausta.')).toBeInTheDocument();
    expect(within(dialog).queryByText('Materiaalit')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Aloita projekti' })).toBeDisabled();
  });

  it('names a theme without a name', async () => {
    render(<MemoryRouter><StudentPreviewButton kind="theme" data={{ name: '', description: '', materials: '', projects: [] }} /></MemoryRouter>);
    const dialog = await open();
    expect(within(dialog).getByRole('heading', { name: 'Nimetön teema' })).toBeInTheDocument();
    expect(within(dialog).getByText('Teemassa ei ole projekteja.')).toBeInTheDocument();
  });
});
