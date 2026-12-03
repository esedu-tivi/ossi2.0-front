import { ReactNode } from 'react';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './app-sidebar';
import { AppHeader } from './app-header';

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = ({ children }: AppLayoutProps) => (
  <SidebarProvider>
    <AppSidebar />
    {/* min-w-0: wide content (tables) scrolls in its own box instead of widening the page. */}
    <SidebarInset className="min-w-0">
      <AppHeader />
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </SidebarInset>
  </SidebarProvider>
);

export default AppLayout;
