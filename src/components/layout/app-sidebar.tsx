import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/utils/auth-context';
import {
  Home,
  GraduationCap,
  FolderOpen,
  Layers,
  Building2,
  Award,
  ClipboardList,
  Settings,
  Users,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import { UserNav } from './user-nav';
import BrandLogo from '@/components/common/brand-logo';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { usePendingStaffCount } from '@/hooks/usePendingStaffCount';

interface MenuItem {
  text: string;
  icon: React.ReactNode;
  route: string;
  activeMatch?: 'exact' | 'prefix' | 'none';
  /** A number shown next to the item, e.g. staff waiting for approval. */
  count?: number;
}

const teacherMenu: MenuItem[] = [
  { text: 'Etusivu', icon: <Home className="size-4" />, route: '/teacherdashboard' },
  { text: 'Opiskelijat', icon: <GraduationCap className="size-4" />, route: '/teacherdashboard' },
  { text: 'Projektit', icon: <FolderOpen className="size-4" />, route: '/teacherprojects' },
  { text: 'Teemat', icon: <Layers className="size-4" />, route: '/qualificationunitparts' },
  { text: 'Työpaikat', icon: <Building2 className="size-4" />, route: '/workplaces' },
  { text: 'Tutkinnot', icon: <Award className="size-4" />, route: '/qualifications', activeMatch: 'prefix' },
  { text: 'Asetukset', icon: <Settings className="size-4" />, route: '/settings' },
];

const studentMenu: MenuItem[] = [
  { text: 'Etusivu', icon: <Home className="size-4" />, route: '/studentdashboard', activeMatch: 'exact' },
  { text: 'Omat opinnot', icon: <GraduationCap className="size-4" />, route: '/studentdashboard/opinnot', activeMatch: 'prefix' },
  { text: 'Projektit', icon: <FolderOpen className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
  { text: 'Tehtävät', icon: <ClipboardList className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
  { text: 'Arvosanat', icon: <Award className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
  { text: 'Harjoittelujaksot', icon: <Building2 className="size-4" />, route: '/studentdashboard/harjoittelujaksot', activeMatch: 'prefix' },
];

export function AppSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useAuth();

  const { isAdmin } = useTeacherRole();
  const pendingStaff = usePendingStaffCount();
  // An admin also manages users and their roles.
  const menuItems = role === 'teacher'
    ? [...teacherMenu, ...(isAdmin ? [{ text: 'Käyttäjät', icon: <Users className="size-4" />, route: '/users', count: pendingStaff }] : [])]
    : studentMenu;
  const itemIsActive = (item: MenuItem) => {
    if (role === 'teacher') {
      return item.activeMatch === 'prefix'
        ? location.pathname === item.route || location.pathname.startsWith(`${item.route}/`)
        : location.pathname === item.route;
    }

    const match = item.activeMatch ?? 'none';
    if (match === 'none') return false;
    if (match === 'exact') return location.pathname === item.route;
    return location.pathname === item.route || location.pathname.startsWith(`${item.route}/`);
  };

  return (
    <Sidebar>
      <SidebarHeader className="gap-0 p-0">
        {/* The IT-velhot logo on its dark green, with the lime of the logo as a stripe. */}
        <button
          type="button"
          onClick={() => navigate(role === 'teacher' ? '/teacherdashboard' : '/studentdashboard')}
          className="flex items-center border-b-4 border-brand-lime bg-brand-dark px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-brand-lime"
          aria-label="OSSI – etusivulle"
        >
          <BrandLogo />
        </button>
        <div className="p-4">
          <UserNav />
        </div>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.text}>
                  <SidebarMenuButton
                    isActive={itemIsActive(item)}
                    tooltip={item.text}
                    onClick={() => navigate(item.route)}
                  >
                    {item.icon}
                    <span>{item.text}</span>
                    {item.count ? (
                      <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white" aria-label={`${item.count} odottaa hyväksyntää`}>
                        {item.count}
                      </span>
                    ) : null}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
