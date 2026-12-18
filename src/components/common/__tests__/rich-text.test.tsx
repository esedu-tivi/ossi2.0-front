// Stored rich text: a click on an image opens it larger; an image in a link follows the link.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RichText from '../RichText';

describe('RichText', () => {
  it('opens a link to another site in a new tab, also one saved without, and OSSI\'s own in the app', () => {
    render(<MemoryRouter><RichText text={'<p><a href="https://github.com/opiskelija/raportti">Raportti</a> <a href="/themes/12">Teema</a></p>'} /></MemoryRouter>);
    const report = screen.getByRole('link', { name: 'Raportti' });
    expect(report).toHaveAttribute('target', '_blank');
    expect(report).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Teema' })).not.toHaveAttribute('target');
  });

  it('opens a clicked image larger, with its alternative text', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><RichText text={'<p>Katso:</p><img src="/images/abc" alt="Verkon kaavio">'} /></MemoryRouter>);
    await user.click(screen.getByRole('img', { name: 'Verkon kaavio' }));
    const dialog = screen.getByRole('dialog', { name: 'Verkon kaavio' });
    expect(dialog.querySelector('img')).toHaveAttribute('src', '/images/abc');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not open an image in a link', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><RichText text={'<a href="https://example.com"><img src="/images/abc" alt="Logo"></a>'} /></MemoryRouter>);
    await user.click(screen.getByRole('img', { name: 'Logo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
