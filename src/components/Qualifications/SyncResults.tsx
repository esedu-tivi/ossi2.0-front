// Result of checking ePerusteet for changes (Tutkinnot page).

import { Badge } from '@/components/ui/badge';

export interface SyncResult {
  perusteId: number;
  name: string;
  status: 'new' | 'imported' | 'unchanged' | 'failed' | string;
  message?: string | null;
  changes?: {
    addedUnits: string[];
    removedUnits: string[];
    addedCompetences: number;
    removedCompetences: number;
    addedTitles: string[];
    removedTitles: string[];
  } | null;
}

const STATUS: Record<string, { label: string; className: string }> = {
  new: { label: 'Uusi peruste tuotu', className: 'bg-blue-100 text-blue-900' },
  imported: { label: 'Päivitetty', className: 'bg-amber-100 text-amber-900' },
  unchanged: { label: 'Ei muutoksia', className: 'bg-muted text-muted-foreground' },
  failed: { label: 'Tarkistus epäonnistui', className: 'bg-destructive text-white' },
};

function changeLines(changes: NonNullable<SyncResult['changes']>) {
  const lines: string[] = [];
  if (changes.addedUnits.length) lines.push(`Uudet tutkinnon osat: ${changes.addedUnits.join(', ')}`);
  if (changes.removedUnits.length) lines.push(`Poistuneet tutkinnon osat: ${changes.removedUnits.join(', ')}`);
  if (changes.addedCompetences || changes.removedCompetences) {
    lines.push(`Osaamisia lisätty ${changes.addedCompetences}, poistunut ${changes.removedCompetences}`);
  }
  if (changes.addedTitles.length) lines.push(`Uudet tutkintonimikkeet: ${changes.addedTitles.join(', ')}`);
  if (changes.removedTitles.length) lines.push(`Poistuneet tutkintonimikkeet: ${changes.removedTitles.join(', ')}`);
  return lines.length ? lines : ['Peruste on julkaistu uudelleen, mutta tutkinnon osiin, osaamisiin tai nimikkeisiin ei tullut muutoksia.'];
}

const SyncResults = ({ results, checkedAt, labelOf }: {
  results: SyncResult[];
  checkedAt: Date;
  labelOf: (perusteId: number) => string;
}) => {
  const changed = results.filter(r => r.status !== 'unchanged').length;
  return (
    <section className="space-y-2 rounded-lg border bg-card p-4" aria-live="polite">
      <h2 className="font-semibold">
        {changed ? `Muutoksia ${changed} perusteessa` : 'Ei muutoksia ePerusteissa'}
      </h2>
      <p className="text-sm text-muted-foreground">
        Tarkistettu {checkedAt.toLocaleString('fi-FI', { timeZone: 'Europe/Helsinki', dateStyle: 'short', timeStyle: 'short' })}.
        {results.length === 0 && ' Seurattavia perusteita ei löytynyt ePerusteista.'}
      </p>
      <ul className="divide-y">
        {results.map(result => {
          const status = STATUS[result.status] ?? STATUS.unchanged;
          return (
            <li key={result.perusteId} className="space-y-1 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{result.name}</span>
                <span className="text-sm text-muted-foreground">{labelOf(result.perusteId)}</span>
                <Badge className={status.className}>{status.label}</Badge>
              </div>
              {result.status === 'imported' && result.changes && (
                <ul className="list-disc pl-5 text-sm">
                  {changeLines(result.changes).map(line => <li key={line}>{line}</li>)}
                </ul>
              )}
              {result.status === 'failed' && result.message && <p className="text-sm text-destructive">{result.message}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default SyncResults;
