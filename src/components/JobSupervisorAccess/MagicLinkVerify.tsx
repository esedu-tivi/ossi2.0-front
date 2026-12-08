// Opens the link a teacher sent to a job supervisor: starts the session and takes the
// supervisor to their page. The link works once, so it is opened only once.
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@apollo/client';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { VERIFY_MAGIC_LINK } from '@/graphql/JobSupervisorAccess';
import { SUPERVISOR_HOME, SUPERVISOR_LOGIN, loginErrorMessage, saveSupervisorSession } from './supervisor-session';

export default function MagicLinkVerify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [verify] = useMutation(VERIFY_MAGIC_LINK);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const id = params.get('id');
    const token = params.get('token');
    if (!id || !token) {
      setError(loginErrorMessage('Invalid link'));
      return;
    }

    verify({ variables: { id, token } })
      .then(({ data }) => {
        const result = data?.verifyMagicLink;
        if (!result?.ok || !result.jwt || !result.expiresAt) throw new Error(result?.message);
        saveSupervisorSession(result.jwt, result.expiresAt);
        // replace: the used link does not stay in the browser's history
        navigate(SUPERVISOR_HOME, { replace: true });
      })
      .catch((e: Error) => setError(loginErrorMessage(e.message)));
  }, [params, verify, navigate]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kirjautuminen</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Button asChild>
              <Link to={SUPERVISOR_LOGIN} replace>Pyydä kirjautumiskoodi</Link>
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground">Kirjaudutaan…</p>
        )}
      </CardContent>
    </Card>
  );
}
