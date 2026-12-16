import { useLocation } from 'react-router-dom';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { ThemeToggle } from './theme-toggle';
import { UserNav } from './user-nav';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb';

const routeTitles: Record<string, string> = {
  '/teacherdashboard': 'Etusivu',
  '/teacherdashboard/advisees': 'Omat ohjattavat',
  '/studentdashboard': 'Etusivu',
  '/studentdashboard/studies': 'Omat opinnot',
  '/studentdashboard/internships': 'Harjoittelujaksot',
  '/teacherprojects': 'Projektit',
  '/qualificationunitparts': 'Teemat',
  '/workplaces': 'Työpaikat',
  '/internships': 'Harjoittelujaksot',
  '/settings': 'Asetukset',
  '/users': 'Käyttäjät',
  '/profile': 'Oma profiili',
  '/studentdashboard/teachers': 'Opettajat',
  '/message-test': 'Viesti Testi',
};

function getPageTitle(pathname: string): string {
  if (routeTitles[pathname]) {
    return routeTitles[pathname];
  }
  // Handle dynamic routes
  if (pathname.startsWith('/review/')) return 'Projektin tarkistus';
  if (pathname.startsWith('/profiles/')) return 'Profiili';
  if (pathname.startsWith('/studentdashboard/internships/')) return 'Työpäiväkirja';
  if (pathname.startsWith('/project/')) return 'Projektin tiedot';
  if (pathname.startsWith('/workplace/')) return 'Työpaikan tiedot';
  if (pathname.startsWith('/studentprojects/')) return 'Projektin tiedot';
  if (pathname.startsWith('/student/')) return 'Opiskelijan tiedot';
  return 'Ossi 2.0';
}

export function AppHeader() {
  const location = useLocation();
  const title = getPageTitle(location.pathname);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 !h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      {/* Like GitHub: the theme, notifications and the user at the right. */}
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        <UserNav />
      </div>
    </header>
  );
}
