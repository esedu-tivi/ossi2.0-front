// /launch/:slug: signs the user in to an external service. OSSI makes a launch link with a
// one-minute, single-use token and the browser goes there. The service's own login button leads
// here too: without a login OSSI remembers this page (AFTER_LOGIN) and comes back after logging in.
// Opened from the menu in a new tab, the link to the OSSI tab is cut before going to the service.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LAUNCH_SERVICE } from '@/graphql/ExternalServices';

interface LaunchResult { launchExternalService: { success: boolean; message: string | null; url: string | null } }

const goToService = (url: string) => {
  window.opener = null;
  window.location.replace(url);
};

export default function ExternalLaunch({ go = goToService }: { go?: (url: string) => void }) {
  const { slug = '' } = useParams();
  const [launch, { loading }] = useMutation<LaunchResult>(LAUNCH_SERVICE);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const open = useCallback(async () => {
    setError(null);
    try {
      const { data } = await launch({ variables: { slug } });
      const result = data?.launchExternalService;
      if (result?.success && result.url) go(result.url);
      else setError(result?.message ?? 'Palvelun avaaminen epäonnistui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [launch, go, slug]);

  // Once, also in React's development double render.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void open();
  }, [open]);

  return (
    <div className="mx-auto max-w-md space-y-4 p-8 text-center">
      <ExternalLink className="mx-auto size-10 text-primary" aria-hidden />
      <h1 className="text-xl font-semibold">Ulkoinen palvelu</h1>
      {error ? (
        <>
          <p role="alert" className="text-destructive">{error}</p>
          <Button onClick={() => void open()} disabled={loading}>Yritä uudelleen</Button>
        </>
      ) : (
        <p className="text-muted-foreground">Kirjaudutaan palveluun…</p>
      )}
      <p className="text-sm text-muted-foreground">
        Jos sivu ei aukea, palvelu voi toimia vain koulun verkossa.
      </p>
    </div>
  );
}
