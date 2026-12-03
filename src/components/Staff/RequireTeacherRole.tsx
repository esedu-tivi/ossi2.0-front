import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useTeacherRole } from '@/hooks/useTeacherRole';

/** Shows the page only to teachers whose role allows it (issue #57). */
const RequireTeacherRole = ({ allow, children }: { allow: 'admin' | 'reviewer'; children: ReactNode }) => {
  const { loading, isAdmin, canReview } = useTeacherRole();
  if (loading) return null;
  if (allow === 'admin' ? isAdmin : canReview) return <>{children}</>;
  return (
    <div className="mx-auto mt-8 flex max-w-lg items-start gap-3 rounded-md border bg-muted/40 p-4">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
      <div>
        <p className="font-semibold">Sinulla ei ole oikeutta tähän sivuun.</p>
        <p className="text-sm text-muted-foreground">
          {allow === 'admin' ? 'Vain pääkäyttäjä voi muokata projekteja, teemoja ja tutkintoja.' : 'Roolisi ei salli tätä toimintoa.'}
        </p>
      </div>
    </div>
  );
};

export default RequireTeacherRole;
