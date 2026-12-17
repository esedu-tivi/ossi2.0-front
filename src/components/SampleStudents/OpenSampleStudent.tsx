// /sample-students/:id/open, in a new tab: makes the tab the mallioppilas's (its student token from
// the gateway) and goes to the student's front page. The staff member's own tab stays as it was.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OPEN_SAMPLE_STUDENT } from '@/graphql/SampleStudents';
import { startSampleSession } from './session';

interface OpenResult {
  openSampleStudent: { success: boolean; message: string | null; token: string | null; email: string | null; firstName: string | null; lastName: string | null };
}

const goToStudentView = () => {
  window.opener = null;
  window.location.replace('/studentdashboard');
};

export default function OpenSampleStudent({ go = goToStudentView }: { go?: () => void }) {
  const { id = '' } = useParams();
  const [openStudent, { loading }] = useMutation<OpenResult>(OPEN_SAMPLE_STUDENT);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const open = useCallback(async () => {
    setError(null);
    try {
      const result = (await openStudent({ variables: { id } })).data?.openSampleStudent;
      if (result?.success && result.token && result.email) {
        startSampleSession(result.token, result.email, { firstName: result.firstName ?? '', lastName: result.lastName ?? '' });
        go();
      } else setError(result?.message ?? 'Mallioppilaan avaaminen epäonnistui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [openStudent, go, id]);

  // Once, also in React's development double render.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void open();
  }, [open]);

  return (
    <div className="mx-auto max-w-md space-y-4 p-8 text-center">
      <Eye className="mx-auto size-10 text-primary" aria-hidden />
      <h1 className="text-xl font-semibold">Mallioppilaan näkymä</h1>
      {error ? (
        <>
          <p role="alert" className="text-destructive">{error}</p>
          <Button onClick={() => void open()} disabled={loading}>Yritä uudelleen</Button>
        </>
      ) : (
        <p className="text-muted-foreground">Avataan opiskelijan näkymää…</p>
      )}
    </div>
  );
}
