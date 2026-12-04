import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RowActions from '../row-actions';

describe('RowActions', () => {
  it('shows buttons on a wide screen and the same actions with the details behind a menu on a narrow one', async () => {
    const edit = vi.fn();
    const follow = vi.fn();
    render(
      <RowActions
        name="Canvas API"
        details={[{ label: 'Teemat', value: 'Grafiikka' }, { label: 'Tyhjä', value: '' }]}
        actions={[
          { label: 'Muokkaa', onClick: edit },
          false,
          { label: 'Seuraa', onClick: follow, wideHidden: true },
        ]}
      />,
    );
    // Wide screen: the buttons, without the action a column does.
    const buttons = screen.getAllByRole('button', { name: 'Muokkaa' });
    expect(buttons[0]!.parentElement).toHaveClass('hidden', 'md:flex');
    expect(screen.queryByRole('button', { name: 'Seuraa' })).not.toBeInTheDocument();

    // Narrow screen: the menu.
    const menuButton = screen.getByRole('button', { name: 'Lisää: Canvas API' });
    expect(menuButton.parentElement).toHaveClass('md:hidden');
    await userEvent.click(menuButton);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Grafiikka')).toBeInTheDocument();
    expect(within(menu).queryByText('Tyhjä')).not.toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Seuraa' }));
    expect(follow).toHaveBeenCalled();
  });
});
