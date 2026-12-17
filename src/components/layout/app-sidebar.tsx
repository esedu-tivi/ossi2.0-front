import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/utils/auth-context';
import {
  Home,
  GraduationCap,
  FolderOpen,
  Layers,
  Building2,
  Briefcase,
  Award,
  ClipboardList,
  Users,
  History,
  Contact, UserCheck, BookOpen, Columns3, CalendarOff, Presentation, ExternalLink, UserRound, MessageSquarePlus, MessageSquareText } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
} from '@/components/ui/sidebar';
import BrandLogo from '@/components/common/brand-logo';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { usePendingStaffCount } from '@/hooks/usePendingStaffCount';
import { useNewFeedbackCount } from '@/hooks/useNewFeedbackCount';
import FeedbackDialog from '@/components/Feedback/FeedbackDialog';
import { useMenuServices, type MenuService } from '@/hooks/useMenuServices';
import { ServiceIcon } from '@/components/ExternalServices/icons';
import { launchPath } from '@/components/ExternalServices/launch';

interface MenuItem {
  text: string;
  icon: React.ReactNode;
  route: string;
  activeMatch?: 'exact' | 'prefix' | 'none';
  /** A number shown next to the item, e.g. staff waiting for approval. */
  count?: number;
  /** What the number means, for screen readers. */
  countLabel?: string;
  /** Pages under these are also the item's, e.g. a student's page under the front page. */
  alsoActive?: string[];
  /** Opens in a new tab, e.g. the TVP-simulaattori. */
  newTab?: boolean;
}

interface MenuGroup {
  /** Shown above the group's items; the first group has none. */
  label?: string;
  items: MenuItem[];
}

const FRONT_PAGE: MenuItem = { text: 'Etusivu', icon: <Home className="size-4" />, route: '/teacherdashboard', alsoActive: ['/teacherdashboard/students'] };
const INSTRUCTIONS: MenuItem = { text: 'Ohjeet', icon: <BookOpen className="size-4" />, route: '/instructions', activeMatch: 'prefix' };
/** Opens the feedback form (FeedbackDialog), for everyone. */
const FEEDBACK: MenuItem = { text: 'Anna palautetta', icon: <MessageSquarePlus className="size-4" />, route: '', activeMatch: 'none' };
/**
 * The external services for the user (Ylläpito > Ulkoiset palvelut), each signed in through OSSI
 * (/launch/<slug>) in a new tab. Opened without noopener so that the new tab gets the login
 * (sessionStorage); the launch page cuts the opener.
 */
const serviceItems = (services: MenuService[]): MenuItem[] =>
  services.map(s => ({ text: s.name, icon: <ServiceIcon icon={s.icon} />, route: launchPath(s.slug), newTab: true }));

/**
 * The teacher's menu in groups. The front page has the list of students, so it is not in the
 * menu twice; the instructions are at the bottom.
 */
function teacherGroups(isAdmin: boolean, pendingStaff: number, services: MenuService[], newFeedback = 0): MenuGroup[] {
  return [
    { items: [FRONT_PAGE] },
    {
      label: 'Ohjaus',
      items: [
        { text: 'Omat ohjattavat', icon: <UserCheck className="size-4" />, route: '/teacherdashboard/advisees' },
        { text: 'Näytöt', icon: <Presentation className="size-4" />, route: '/demos' },
        { text: 'Harjoittelujaksot', icon: <Briefcase className="size-4" />, route: '/internships' },
        { text: 'Työpaikat', icon: <Building2 className="size-4" />, route: '/workplaces', activeMatch: 'prefix' },
      ],
    },
    {
      label: 'Opetussisällöt',
      items: [
        { text: 'Projektit', icon: <FolderOpen className="size-4" />, route: '/teacherprojects', activeMatch: 'prefix' },
        { text: 'Teemat', icon: <Layers className="size-4" />, route: '/qualificationunitparts', activeMatch: 'prefix' },
        { text: 'Tutkinnot', icon: <Award className="size-4" />, route: '/qualifications', activeMatch: 'prefix' },
        { text: 'Mallioppilaat', icon: <UserRound className="size-4" />, route: '/sample-students' },
        ...(isAdmin ? [{ text: 'Sisältöeditori', icon: <Columns3 className="size-4" />, route: '/curriculum' }] : []),
      ],
    },
    ...(services.length > 0 ? [{ label: 'Työkalut', items: serviceItems(services) }] : []),
    // An admin also manages users and their roles.
    ...(isAdmin ? [{
      label: 'Ylläpito',
      items: [
        { text: 'Käyttäjät', icon: <Users className="size-4" />, route: '/users', count: pendingStaff, countLabel: 'odottaa hyväksyntää' },
        { text: 'Toimintaloki', icon: <History className="size-4" />, route: '/activity' },
        { text: 'Lomat', icon: <CalendarOff className="size-4" />, route: '/holidays' },
        { text: 'Ulkoiset palvelut', icon: <ExternalLink className="size-4" />, route: '/external-services' },
        { text: 'Palautteet', icon: <MessageSquareText className="size-4" />, route: '/feedback', count: newFeedback, countLabel: 'uutta palautetta' },
      ],
    }] : []),
  ];
}

const studentGroups = (services: MenuService[]): MenuGroup[] => [{
  items: [
    { text: 'Etusivu', icon: <Home className="size-4" />, route: '/studentdashboard', activeMatch: 'exact' },
    { text: 'Omat opinnot', icon: <GraduationCap className="size-4" />, route: '/studentdashboard/studies', activeMatch: 'prefix' },
    { text: 'Projektit', icon: <FolderOpen className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
    { text: 'Tehtävät', icon: <ClipboardList className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
    { text: 'Arvosanat', icon: <Award className="size-4" />, route: '/studentdashboard', activeMatch: 'none' },
    { text: 'Harjoittelujaksot', icon: <Building2 className="size-4" />, route: '/studentdashboard/internships', activeMatch: 'prefix' },
    { text: 'Opettajat', icon: <Contact className="size-4" />, route: '/studentdashboard/teachers', activeMatch: 'prefix' },
    ...serviceItems(services),
  ],
}];

export function AppSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useAuth();

  const { isAdmin } = useTeacherRole();
  const pendingStaff = usePendingStaffCount();
  const newFeedback = useNewFeedbackCount();
  const services = useMenuServices();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const groups = role === 'teacher' ? teacherGroups(isAdmin, pendingStaff, services, newFeedback) : studentGroups(services);
  const open = (item: MenuItem) => (item.newTab ? window.open(item.route, '_blank') : navigate(item.route));
  const under = (path: string) => location.pathname === path || location.pathname.startsWith(`${path}/`);
  const itemIsActive = (item: MenuItem) => {
    if (item.alsoActive?.some(under)) return true;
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
      <SidebarHeader className="h-14 justify-center border-b px-4 py-0">
        {/* The logo leads to the front page; notifications and the user are in the top bar. */}
        <button
          type="button"
          onClick={() => navigate(role === 'teacher' ? '/teacherdashboard' : '/studentdashboard')}
          className="flex w-fit items-center rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring"
          aria-label="OSSI – etusivulle"
        >
          <BrandLogo />
        </button>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group, index) => (
          <SidebarGroup key={group.label ?? index}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu aria-label={group.label}>
                {group.items.map(item => <MenuLink key={item.text} item={item} active={itemIsActive(item)} onOpen={() => open(item)} />)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t">
        <SidebarMenu>
          <MenuLink item={INSTRUCTIONS} active={itemIsActive(INSTRUCTIONS)} onOpen={() => navigate(INSTRUCTIONS.route)} />
          <MenuLink item={FEEDBACK} active={false} onOpen={() => setFeedbackOpen(true)} />
        </SidebarMenu>
      </SidebarFooter>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </Sidebar>
  );
}

function MenuLink({ item, active, onOpen }: { item: MenuItem; active: boolean; onOpen: () => void }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={active} tooltip={item.text} onClick={onOpen}>
        {item.icon}
        <span>{item.text}</span>
        {item.count ? (
          <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white" aria-label={`${item.count} ${item.countLabel ?? ''}`.trim()}>
            {item.count}
          </span>
        ) : null}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
