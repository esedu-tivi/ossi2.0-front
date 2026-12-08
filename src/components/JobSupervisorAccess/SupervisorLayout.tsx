// The pages of a job supervisor (harjoittelujakso): their own Apollo client and token, and
// a plain layout without the teachers' and students' menus.
import { ApolloProvider } from '@apollo/client';
import { Outlet } from 'react-router-dom';
import BrandLogo from '@/components/common/brand-logo';
import { supervisorClient } from './supervisor-session';

export default function SupervisorLayout() {
  return (
    <ApolloProvider client={supervisorClient}>
      <div className="flex min-h-screen flex-col items-center gap-6 bg-muted p-4 pt-10">
        <BrandLogo className="h-12" />
        <main className="w-full max-w-3xl">
          <Outlet />
        </main>
      </div>
    </ApolloProvider>
  );
}
