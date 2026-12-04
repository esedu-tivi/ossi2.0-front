// "Tutkinnot": the perusteet imported from ePerusteet, grouped by qualification
// (koulutuskoodi) with every imported version.

import { useState } from 'react';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GET_QUALIFICATIONS } from '@/graphql/GetQualifications';
import { SYNC_QUALIFICATIONS } from '@/graphql/QualificationMutations';
import SyncResults, { type SyncResult } from './SyncResults';
import {
  ePerusteetUrl,
  formatDate,
  qualificationStatus,
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  validityText,
} from './qualification-status';

interface QualificationRow {
  id: number;
  name: string | null;
  diaarinumero: string | null;
  educationCode: string | null;
  validFrom: string | null;
  validUntil: string | null;
  transitionEndsAt: string | null;
  syncedAt: string | null;
  unitCount: number | null;
  titleCount: number | null;
}

const QualificationList = () => {
  // Only an admin changes qualifications and units.
  const { isAdmin } = useTeacherRole();
  const { data, loading, error } = useQuery<{ qualifications: QualificationRow[] }>(GET_QUALIFICATIONS);
  const [sync, { loading: syncing }] = useMutation(SYNC_QUALIFICATIONS, {
    refetchQueries: [{ query: GET_QUALIFICATIONS }],
    awaitRefetchQueries: true,
  });
  const [syncState, setSyncState] = useState<{ results: SyncResult[]; checkedAt: Date } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const checkChanges = async () => {
    setSyncError(null);
    try {
      const { data: result } = await sync();
      const response = result?.syncQualifications;
      if (!response?.success) {
        setSyncError(response?.message ?? 'Tarkistus epäonnistui.');
        return;
      }
      setSyncState({ results: response.results ?? [], checkedAt: new Date() });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading) return <p className="p-4">Ladataan tutkintoja...</p>;
  if (error) return <p className="p-4 text-destructive">Tutkintojen haku epäonnistui: {error.message}</p>;

  const qualifications = data?.qualifications ?? [];
  const groups = new Map<string, QualificationRow[]>();
  for (const q of qualifications) {
    const key = q.educationCode ?? `peruste-${q.id}`;
    groups.set(key, [...(groups.get(key) ?? []), q]);
  }
  const lastSync = qualifications.map(q => q.syncedAt).filter(Boolean).sort().at(-1);
  const labelOf = (perusteId: number) => {
    const q = qualifications.find(row => row.id === perusteId);
    return q?.diaarinumero ? `peruste ${q.diaarinumero}` : `peruste ${perusteId}`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="text-2xl font-semibold">Tutkinnot</h1>
          <p className="text-sm text-muted-foreground">
            Tutkinnon perusteet tuodaan ePerusteista automaattisesti. Avaa peruste nähdäksesi sen tutkinnon osat ja
            osaamiset (ammattitaitovaatimukset).
            {lastSync && ` Päivitetty viimeksi ${formatDate(lastSync)}.`}
          </p>
        </div>
        {isAdmin && <Button onClick={checkChanges} disabled={syncing}>
          <RefreshCw className={syncing ? 'animate-spin' : undefined} />
          {syncing ? 'Tarkistetaan...' : 'Tarkista muutokset ePerusteista'}
        </Button>}
      </div>

      {syncError && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">Tarkistus epäonnistui: {syncError}</p>}
      {syncState && <SyncResults results={syncState.results} checkedAt={syncState.checkedAt} labelOf={labelOf} />}

      {groups.size === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Tutkintoja ei ole vielä tuotu ePerusteista.
        </p>
      )}

      {[...groups.entries()].map(([code, versions]) => (
        <section key={code} className="overflow-hidden rounded-lg border bg-card">
          <div className="border-b bg-muted/40 px-4 py-3">
            <h2 className="font-semibold">{versions[0].name}</h2>
            {versions[0].educationCode && (
              <p className="text-sm text-muted-foreground">Koulutuskoodi {versions[0].educationCode}</p>
            )}
          </div>
          <ul className="divide-y">
            {versions.map(q => {
              const status = qualificationStatus(q);
              return (
                <li key={q.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <Link
                    to={`/qualifications/${q.id}`}
                    className="group flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium group-hover:underline">Peruste {q.diaarinumero ?? q.id}</span>
                        <Badge className={STATUS_BADGE_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {validityText(q)} · {q.unitCount ?? 0} tutkinnon osaa · {q.titleCount ?? 0} tutkintonimikettä
                      </p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                  <a
                    href={ePerusteetUrl(q.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
                  >
                    ePerusteet <ExternalLink className="size-3" />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default QualificationList;
