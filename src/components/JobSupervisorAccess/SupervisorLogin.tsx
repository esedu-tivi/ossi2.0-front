// A job supervisor logs in with a code sent to their email, e.g. when the week's session
// has ended. The answer to the email is the same whether or not it is known.
import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { useLocation, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { REQUEST_JOB_SUPERVISOR_CODE, VERIFY_JOB_SUPERVISOR_CODE } from '@/graphql/JobSupervisorAccess';
import { SUPERVISOR_HOME, loginErrorMessage, saveSupervisorSession } from './supervisor-session';

export default function SupervisorLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [requestCode, { loading: requesting }] = useMutation(REQUEST_JOB_SUPERVISOR_CODE);
  const [verifyCode, { loading: verifying }] = useMutation(VERIFY_JOB_SUPERVISOR_CODE);

  const handleRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await requestCode({ variables: { email: email.trim() } });
      setCodeSent(true);
    } catch {
      setError('Koodin pyytäminen epäonnistui. Yritä hetken päästä uudelleen.');
    }
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const { data } = await verifyCode({ variables: { email: email.trim(), code: code.replace(/\s/g, '') } });
      const result = data?.verifyJobSupervisorCode;
      if (!result?.ok || !result.jwt || !result.expiresAt) throw new Error(result?.message);
      saveSupervisorSession(result.jwt, result.expiresAt);
      navigate(SUPERVISOR_HOME, { replace: true });
    } catch (e) {
      setError(loginErrorMessage((e as Error).message));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Työpaikkaohjaajan kirjautuminen</CardTitle>
        <CardDescription>
          Saat sähköpostiisi kertakäyttöisen koodin. Kirjautuminen on voimassa viikon.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notice && !codeSent && <p role="status">{notice}</p>}

        {!codeSent ? (
          <form onSubmit={handleRequest} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="supervisor-email">Sähköposti</Label>
              <Input id="supervisor-email" type="email" autoComplete="email" required
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <Button type="submit" disabled={requesting || !email.trim()}>Lähetä koodi</Button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-3">
            <p>
              Jos osoitteella {email.trim()} on käynnissä oleva harjoittelujakso, lähetimme siihen koodin.
              Koodi on voimassa 15 minuuttia.
            </p>
            <div className="space-y-1">
              <Label htmlFor="supervisor-code">Koodi</Label>
              <Input id="supervisor-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required
                value={code} onChange={e => setCode(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={verifying || code.replace(/\s/g, '').length !== 6}>Kirjaudu</Button>
              <Button type="button" variant="outline" onClick={() => { setCodeSent(false); setCode(''); setError(null); }}>
                Vaihda sähköposti tai pyydä uusi koodi
              </Button>
            </div>
          </form>
        )}

        {error && <p role="alert" className="text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
