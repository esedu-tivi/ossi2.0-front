import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AppSidebar } from '../app-sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';

// The teacher is an admin: all actions are shown (issue #57).
const mockRole = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('@/hooks/useTeacherRole', () => ({
  useTeacherRole: () => ({ role: mockRole.isAdmin ? 'ADMIN' : 'TEACHER', loading: false, isAdmin: mockRole.isAdmin, canReview: true, isPending: false }),
  ROLE_LABEL: { ADMIN: 'Pääkäyttäjä', TEACHER: 'Opettaja', COUNSELOR: 'Opo', PENDING: 'Odottaa hyväksyntää' },
}));
vi.mock('@/hooks/usePendingStaffCount', () => ({ usePendingStaffCount: () => 0 }));

const mockNavigate = vi.fn();
const mockUseLocation = vi.fn();
const mockUseAuth = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => mockUseLocation(),
}));

vi.mock('@/utils/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock UserNav to avoid needing Apollo, MSAL, etc.
vi.mock('../user-nav', () => ({
  UserNav: () => <div data-testid="user-nav">UserNav</div>,
}));

describe('AppSidebar', () => {
  beforeEach(() => {
    mockUseLocation.mockReturnValue({ pathname: '/teacherdashboard' });
    mockNavigate.mockReset();
    mockRole.isAdmin = true;
  });

  it('shows teacher menu when role is teacher', () => {
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    expect(screen.getByText('Etusivu')).toBeInTheDocument();
    // The front page has the list of students, so it is not in the menu twice.
    expect(screen.queryByText('Opiskelijat')).not.toBeInTheDocument();
    expect(screen.getByText('Projektit')).toBeInTheDocument();
    expect(screen.getByText('Teemat')).toBeInTheDocument();
    expect(screen.getByText('Työpaikat')).toBeInTheDocument();
    expect(screen.getByText('Tutkinnot')).toBeInTheDocument();
    // The settings are in the user menu behind the profile picture.
    expect(screen.queryByText('Asetukset')).not.toBeInTheDocument();
  });

  it('shows student menu when role is student', () => {
    mockUseAuth.mockReturnValue({ role: 'student', userEmail: 'opiskelija@esedulainen.fi' });
    mockUseLocation.mockReturnValue({ pathname: '/studentdashboard' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    expect(screen.getByText('Etusivu')).toBeInTheDocument();
    expect(screen.getByText('Projektit')).toBeInTheDocument();
    expect(screen.getByText('Tehtävät')).toBeInTheDocument();
    expect(screen.getByText('Arvosanat')).toBeInTheDocument();

    // Teacher-specific items should not appear
    expect(screen.queryByText('Opiskelijat')).not.toBeInTheDocument();
    expect(screen.queryByText('Teemat')).not.toBeInTheDocument();
    expect(screen.queryByText('Työpaikat')).not.toBeInTheDocument();
  });

  it('menu items have correct Finnish text for teacher', () => {
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    const expectedItems = ['Etusivu', 'Omat ohjattavat', 'Projektit', 'Teemat', 'Työpaikat', 'Harjoittelujaksot', 'Tutkinnot', 'Ohjeet', 'Sisältöeditori'];
    expectedItems.forEach((text) => {
      expect(screen.getByText(text)).toBeInTheDocument();
    });
  });

  it('menu items have correct Finnish text for student', () => {
    mockUseAuth.mockReturnValue({ role: 'student', userEmail: 'opiskelija@esedulainen.fi' });
    mockUseLocation.mockReturnValue({ pathname: '/studentdashboard' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    const expectedItems = ['Etusivu', 'Projektit', 'Tehtävät', 'Arvosanat', 'Ohjeet'];
    expectedItems.forEach((text) => {
      expect(screen.getByText(text)).toBeInTheDocument();
    });
  });

  it('Ohjeet is active on an instruction\'s page and leads to the instructions', () => {
    mockUseAuth.mockReturnValue({ role: 'student', userEmail: 'opiskelija@esedulainen.fi' });
    mockUseLocation.mockReturnValue({ pathname: '/instructions/3' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    const item = screen.getByText('Ohjeet').closest('button')!;
    expect(item).toHaveAttribute('data-active', 'true');
    item.click();
    expect(mockNavigate).toHaveBeenCalledWith('/instructions');
  });

  it('groups the teacher\'s menu, the instructions at the bottom', () => {
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });
    render(<SidebarProvider><AppSidebar /></SidebarProvider>);

    const items = (label: string) => within(screen.getByRole('list', { name: label })).getAllByRole('button').map(b => b.textContent);
    expect(items('Ohjaus')).toEqual(['Omat ohjattavat', 'Näytöt', 'Harjoittelujaksot', 'Työpaikat']);
    expect(items('Opetussisällöt')).toEqual(['Projektit', 'Teemat', 'Tutkinnot', 'Sisältöeditori']);
    expect(items('Ylläpito')).toEqual(['Käyttäjät', 'Toimintaloki', 'Lomat']);
    expect(screen.getByText('Ohjeet').closest('[data-sidebar="footer"]')).not.toBeNull();
  });

  it('shows a teacher who is not an admin no administration', () => {
    mockRole.isAdmin = false;
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });
    render(<SidebarProvider><AppSidebar /></SidebarProvider>);
    expect(screen.queryByText('Ylläpito')).not.toBeInTheDocument();
    expect(screen.queryByText('Sisältöeditori')).not.toBeInTheDocument();
    expect(screen.queryByText('Käyttäjät')).not.toBeInTheDocument();
    expect(screen.getByText('Opetussisällöt')).toBeInTheDocument();
  });

  it('keeps the front page chosen on a student\'s page, and a project\'s page under Projektit', () => {
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });
    mockUseLocation.mockReturnValue({ pathname: '/teacherdashboard/students/12' });
    const { unmount } = render(<SidebarProvider><AppSidebar /></SidebarProvider>);
    expect(screen.getByText('Etusivu').closest('button')).toHaveAttribute('data-active', 'true');
    unmount();

    mockUseLocation.mockReturnValue({ pathname: '/teacherprojects/5' });
    render(<SidebarProvider><AppSidebar /></SidebarProvider>);
    expect(screen.getByText('Projektit').closest('button')).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('Etusivu').closest('button')).toHaveAttribute('data-active', 'false');
  });
});
