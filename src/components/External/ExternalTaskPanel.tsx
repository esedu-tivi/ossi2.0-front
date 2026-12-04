// A teacher's view of an external task (#80): the key (an admin creates or replaces it; it is
// shown only once), how another system sends a result, and the results it has sent.

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Check, Copy, KeyRound, PlugZap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { CREATE_EXTERNAL_KEY, GET_EXTERNAL_RESULTS } from '@/graphql/ExternalTasks';
import { externalResultsUrl } from '@/lib/external-tasks';

interface Result {
  id: string; createdAt: string; studentEmail: string | null; studentName: string | null;
  passed: boolean | null; score: number | null; details: string | null; url: string | null; error: string | null;
}
interface ResultsData { externalResults: { keyHint: string | null; keyCreatedAt: string | null; results: Result[] | null } | null }

const when = (value: string) => new Date(value).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button type="button" variant="outline" size="sm" aria-label={label} onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        // No clipboard: the text can be selected by hand.
      }
    }}>
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? 'Kopioitu' : 'Kopioi'}
    </Button>
  );
}

export default function ExternalTaskPanel({ projectId, canManageKey }: { projectId: string; canManageKey: boolean }) {
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const { data } = useQuery<ResultsData>(GET_EXTERNAL_RESULTS, { variables: { projectId }, fetchPolicy: 'cache-and-network', pollInterval: 30_000 });
  const [createKey, { loading }] = useMutation(CREATE_EXTERNAL_KEY, { refetchQueries: [GET_EXTERNAL_RESULTS] });
  const [newKey, setNewKey] = useState<string | null>(null);

  const info = data?.externalResults;
  const results = info?.results ?? [];
  const url = externalResultsUrl();
  const example = `curl -X POST ${url} \\
  -H "Authorization: Bearer ${newKey ?? '<avain>'}" \\
  -H "Content-Type: application/json" \\
  -d '{"studentEmail": "etunimi.sukunimi@esedulainen.fi", "passed": true, "score": 100}'`;

  const generate = async () => {
    if (info?.keyHint) {
      const ok = await confirm({
        title: 'Vaihda avain',
        description: 'Uusi avain korvaa vanhan. Järjestelmät, jotka käyttävät vanhaa avainta, eivät voi enää lähettää tuloksia, ennen kuin vaihdat niihin uuden avaimen.',
        confirmText: 'Vaihda avain',
        cancelText: 'Peruuta',
      });
      if (!ok) return;
    }
    try {
      const { data: created } = await createKey({ variables: { projectId } });
      const response = created?.createExternalKey;
      if (!response?.success || !response.key) return addAlert(response?.message ?? 'Avaimen luonti epäonnistui.', 'error');
      setNewKey(response.key);
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-4">
        <CardTitle className="flex items-center gap-2 text-base"><PlugZap className="size-5" /> Ulkoinen tehtävä</CardTitle>
        <p className="text-sm text-muted-foreground">
          Tehtävän tarkistaa toinen järjestelmä, esimerkiksi GitHub Actions, joka lähettää opiskelijan tuloksen OSSIin.
          Hyväksytty tulos hyväksyy projektin ja kuittaa sen osaamiset.
        </p>
      </CardHeader>
      <CardContent className="space-y-5 pt-4">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4" /> Avain</h3>
          {newKey ? (
            <div role="status" className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <p className="font-medium">Tallenna avain nyt: se näytetään vain kerran.</p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all rounded bg-background px-2 py-1 font-mono text-xs text-foreground">{newKey}</code>
                <CopyButton text={newKey} label="Kopioi avain" />
              </div>
            </div>
          ) : info?.keyHint ? (
            <p className="text-sm">Avain luotu {info.keyCreatedAt ? when(info.keyCreatedAt) : ''}, päättyy <code className="font-mono">…{info.keyHint}</code>.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Avainta ei ole vielä luotu, joten tuloksia ei voi lähettää.</p>
          )}
          {canManageKey
            ? <Button variant="outline" size="sm" disabled={loading} onClick={generate}>{info?.keyHint ? 'Vaihda avain' : 'Luo avain'}</Button>
            : <p className="text-xs text-muted-foreground">Avaimen luo pääkäyttäjä.</p>}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Tuloksen lähetys</h3>
          <p className="text-sm">
            Järjestelmä lähettää tuloksen osoitteeseen <code className="break-all font-mono text-xs">{url}</code>. Avain annetaan otsakkeessa,
            ja opiskelija tunnistetaan OSSI-sähköpostista. <code className="font-mono text-xs">passed: true</code> hyväksyy projektin.
          </p>
          <div className="relative">
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs"><code>{example}</code></pre>
            <div className="absolute top-2 right-2"><CopyButton text={example} label="Kopioi esimerkki" /></div>
          </div>
          <p className="text-xs text-muted-foreground">Valmis GitHub Actions -esimerkki on backendin ohjeessa docs/external-tasks.md.</p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Vastaanotetut tulokset ({results.length})</h3>
          {results.length === 0 ? <p className="text-sm text-muted-foreground">Ei vielä tuloksia.</p> : (
            <ul className="divide-y rounded-md border text-sm">
              {results.map(r => (
                <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
                  <span className="w-36 shrink-0 text-muted-foreground tabular-nums">{when(r.createdAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{r.studentName ?? r.studentEmail ?? '–'}</span>
                    {r.details && <span className="block text-muted-foreground">{r.details}</span>}
                    {r.error && <span className="block text-destructive">{r.error}</span>}
                    {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-link underline-offset-2 hover:underline">Tarkistuksen tiedot</a>}
                  </span>
                  <span className="shrink-0">
                    {r.error ? <Badge variant="destructive">Virhe</Badge>
                      : r.passed ? <Badge className="bg-green-100 text-green-900">Läpi{r.score !== null ? ` · ${r.score}` : ''}</Badge>
                        : <Badge variant="outline">Ei läpi{r.score !== null ? ` · ${r.score}` : ''}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
      <ConfirmDialog />
    </Card>
  );
}
