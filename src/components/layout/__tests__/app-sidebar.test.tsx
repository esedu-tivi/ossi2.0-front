import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppSidebar } from '../app-sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';

// The teacher is an admin: all actions are shown (issue #57).
vi.mock('@/hooks/useTeacherRole', () => ({
  useTeacherRole: () => ({ role: 'ADMIN', loading: false, isAdmin: true, canReview: true, isPending: false }),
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
  });

  it('shows teacher menu when role is teacher', () => {
    mockUseAuth.mockReturnValue({ role: 'teacher', userEmail: 'opettaja@esedu.fi' });

    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    );

    expect(screen.getByText('Etusivu')).toBeInTheDocument();
    expect(screen.getByText('Opiskelijat')).toBeInTheDocument();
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

    const expectedItems = ['Etusivu', 'Opiskelijat', 'Omat ohjattavat', 'Projektit', 'Teemat', 'Työpaikat', 'Harjoittelujaksot', 'Tutkinnot', 'Ohjeet', 'Sisältöeditori'];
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
});
