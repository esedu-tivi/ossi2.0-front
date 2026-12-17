// "Palaa" goes back, or to the front page when the page was opened in a new tab.
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import AuthContext from '@/utils/auth-context';
import BackButton from '../back-button';

const Here = ({ name }: { name: string }) => <p>{name}</p>;
const ToTheme = () => {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/studentdashboard/themes/5')}>Teemaan</button>;
};
/** OSSI's own link to a theme, as InternalLinkRedirect. */
const ThemeLink = () => <Navigate replace to={`/studentdashboard/themes/${useParams().id}`} />;

/** The tab opens at the address, with no history of its own. */
const show = (path: string, role: 'student' | 'teacher' = 'student') => {
  window.history.replaceState(null, '', path);
  return render(
    <AuthContext.Provider value={{ role } as never}>
      <BrowserRouter>
        <Routes>
          <Route path="/studentdashboard" element={<><Here name="Opiskelijan etusivu" /><ToTheme /></>} />
          <Route path="/teacherdashboard" element={<Here name="Opettajan etusivu" />} />
          <Route path="/themes/:id" element={<ThemeLink />} />
          <Route path="/studentdashboard/themes/:id" element={<><Here name="Teema" /><BackButton /></>} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>,
  );
};

beforeEach(() => window.history.replaceState(null, '', '/'));

describe('BackButton', () => {
  it('goes back to the previous page', async () => {
    const user = userEvent.setup();
    show('/studentdashboard');
    await user.click(screen.getByRole('button', { name: 'Teemaan' }));
    expect(screen.getByText('Teema')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Palaa' }));
    expect(await screen.findByText('Opiskelijan etusivu')).toBeInTheDocument();
  });

  it('opened in a new tab, goes to the front page of the role', async () => {
    const user = userEvent.setup();
    show('/studentdashboard/themes/5');
    await user.click(screen.getByRole('button', { name: 'Palaa' }));
    expect(screen.getByText('Opiskelijan etusivu')).toBeInTheDocument();
  });

  it('opened in a new tab from OSSI’s theme link, also goes to the front page', async () => {
    const user = userEvent.setup();
    show('/themes/5');
    expect(await screen.findByText('Teema')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Palaa' }));
    expect(screen.getByText('Opiskelijan etusivu')).toBeInTheDocument();
  });

  it('a teacher goes to the teacher’s front page', async () => {
    const user = userEvent.setup();
    show('/studentdashboard/themes/5', 'teacher');
    await user.click(screen.getByRole('button', { name: 'Palaa' }));
    expect(screen.getByText('Opettajan etusivu')).toBeInTheDocument();
  });
});
