// Takes units of another qualification (any vocational peruste in ePerusteet) into
// this qualification's perusteet, e.g. one unit of Liiketoiminnan perustutkinto
// offered to TVP students. Step 1: choose the peruste, step 2: choose the units.

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { ArrowLeft, Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { GET_QUALIFICATIONS } from '@/graphql/GetQualifications';
import {
  ADD_UNITS_FROM_OTHER_QUALIFICATION,
  GET_EPERUSTEET_QUALIFICATIONS,
  GET_EPERUSTEET_UNITS,
} from '@/graphql/QualificationMutations';
import PerustePicker from './PerustePicker';
import {
  defaultPerusteIds,
  qualificationStatus,
  sameQualification,
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  validityText,
  type PerusteOption,
} from './qualification-status';

interface EPeruste extends PerusteOption { name: string }
interface EUnit {
  id: number;
  name: string;
  scope: number | null;
  inQualificationIds: number[];
  competenceRequirementGroups: { id: number; title: string; requirements: { id: number; description: string }[] }[];
}

const normalize = (text: string | null | undefined) => (text ?? '').toLocaleLowerCase('fi');

const BorrowUnitsDialog = ({ open, qualification, onClose, onSaved }: {
  open: boolean;
  qualification: { id: number; educationCode: string | null };
  onClose: () => void;
  onSaved: (message: string) => void;
}) => {
  const [search, setSearch] = useState('');
  const [peruste, setPeruste] = useState<EPeruste | null>(null);
  const [unitIds, setUnitIds] = useState<Set<number>>(new Set());
  const [perusteIds, setPerusteIds] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const { data: ownData } = useQuery<{ qualifications: PerusteOption[] }>(GET_QUALIFICATIONS, { skip: !open });
  const { data: listData, loading: listLoading, error: listError } = useQuery<{ ePerusteetQualifications: EPeruste[] }>(
    GET_EPERUSTEET_QUALIFICATIONS, { skip: !open });
  const { data: unitData, loading: unitsLoading, error: unitsError } = useQuery<{ ePerusteetUnits: EUnit[] }>(GET_EPERUSTEET_UNITS, {
    variables: { perusteId: String(peruste?.id) },
    skip: !open || !peruste,
    fetchPolicy: 'network-only',
  });
  const [addUnits, { loading: saving }] = useMutation(ADD_UNITS_FROM_OTHER_QUALIFICATION);

  const own = sameQualification(ownData?.qualifications ?? [], qualification);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setPeruste(null);
    setUnitIds(new Set());
    setError(null);
  }, [open]);

  useEffect(() => {
    if (open && ownData) setPerusteIds(defaultPerusteIds(own, qualification.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the list arrives
  }, [open, ownData, qualification.id]);

  // Other qualifications only, current and in-transition versions first.
  const term = normalize(search.trim());
  const perusteet = useMemo(() => (listData?.ePerusteetQualifications ?? [])
    .filter(p => !(qualification.educationCode && p.educationCode === qualification.educationCode))
    .filter(p => !term || normalize(p.name).includes(term) || normalize(p.diaarinumero).includes(term)),
  [listData, qualification.educationCode, term]);

  const units = (unitData?.ePerusteetUnits ?? []).filter(u => !term || !peruste || normalize(u.name).includes(term));
  /** Already in every chosen OSSI peruste: nothing to add. */
  const alreadyIn = (unit: EUnit) => perusteIds.size > 0 && [...perusteIds].every(id => unit.inQualificationIds.includes(id));

  const choosePeruste = (p: EPeruste) => {
    setPeruste(p);
    setSearch('');
    setUnitIds(new Set());
    setError(null);
  };

  const save = async () => {
    setError(null);
    if (!peruste) return;
    if (unitIds.size === 0) return setError('Valitse vähintään yksi tutkinnon osa.');
    if (perusteIds.size === 0) return setError('Valitse vähintään yksi oma peruste.');
    try {
      const { data } = await addUnits({
        variables: { perusteId: String(peruste.id), unitIds: [...unitIds].map(String), qualificationIds: [...perusteIds].map(String) },
      });
      const response = data?.addUnitsFromOtherQualification;
      if (!response?.success) return setError(response?.message ?? 'Lisäys epäonnistui.');
      onSaved(`Lisättiin ${unitIds.size} tutkinnon osaa perusteesta ${peruste.name}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Lisää tutkinnon osa toisesta tutkinnosta</DialogTitle>
          <DialogDescription>
            {peruste
              ? <>Valitse tutkinnon osat perusteesta <strong>{peruste.name}</strong> ({peruste.diaarinumero ?? peruste.id}).</>
              : 'Hae ammatillinen peruste ePerusteista ja valitse sen tutkinnon osat tähän tutkintoon. Tutkinnon osat tulevat osaamisineen.'}
          </DialogDescription>
        </DialogHeader>

        <div className="border-b bg-muted/40 px-6 py-3">
          <div className="flex items-center gap-2">
            {peruste && (
              <Button variant="ghost" size="sm" onClick={() => { setPeruste(null); setSearch(''); }}>
                <ArrowLeft /> Perusteet
              </Button>
            )}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={peruste ? 'Hae tutkinnon osaa' : 'Hae tutkintoa, esim. liiketoiminta'}
                aria-label={peruste ? 'Hae tutkinnon osaa' : 'Hae tutkintoa'}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {!peruste && (
            <>
              {listLoading && <p className="text-sm text-muted-foreground">Haetaan perusteita ePerusteista...</p>}
              {listError && <p className="text-sm text-destructive">Perusteiden haku epäonnistui: {listError.message}</p>}
              {!listLoading && !listError && perusteet.length === 0 && <p className="text-sm text-muted-foreground">Ei osumia.</p>}
              <ul className="divide-y">
                {perusteet.slice(0, 100).map(p => {
                  const status = qualificationStatus(p);
                  return (
                    <li key={p.id}>
                      <button type="button" onClick={() => choosePeruste(p)}
                        className="flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                          {p.name}
                          <Badge className={STATUS_BADGE_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
                        </span>
                        <span className="text-xs text-muted-foreground">{p.diaarinumero ?? p.id} · {validityText(p)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {perusteet.length > 100 && <p className="pt-2 text-xs text-muted-foreground">Näytetään 100 ensimmäistä. Tarkenna hakua.</p>}
            </>
          )}

          {peruste && (
            <div className="space-y-4">
              {unitsLoading && <p className="text-sm text-muted-foreground">Haetaan tutkinnon osia...</p>}
              {unitsError && <p className="text-sm text-destructive">Tutkinnon osien haku epäonnistui: {unitsError.message}</p>}
              <ul className="space-y-1">
                {units.map(unit => {
                  const already = alreadyIn(unit);
                  const count = unit.competenceRequirementGroups.reduce((n, g) => n + g.requirements.length, 0);
                  return (
                    <li key={unit.id} className="rounded-md border px-3 py-2">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={`borrow-${unit.id}`}
                          className="mt-1"
                          disabled={already}
                          checked={already || unitIds.has(unit.id)}
                          onCheckedChange={checked => setUnitIds(prev => {
                            const next = new Set(prev);
                            if (checked === true) next.add(unit.id); else next.delete(unit.id);
                            return next;
                          })}
                        />
                        <details className="min-w-0 flex-1">
                          <summary className="cursor-pointer">
                            <label htmlFor={`borrow-${unit.id}`} className="font-medium">{unit.name}</label>
                            <span className="ml-2 text-xs text-muted-foreground">
                              {unit.scope != null && `${unit.scope} osp · `}{count} osaamista
                            </span>
                            {already && <Badge variant="secondary" className="ml-2">Jo tutkinnossa</Badge>}
                          </summary>
                          <div className="mt-2 space-y-2 text-sm">
                            {unit.competenceRequirementGroups.map(group => (
                              <div key={group.id}>
                                <div className="font-medium">{group.title}</div>
                                <ul className="list-disc pl-5">
                                  {group.requirements.map(r => <li key={r.id}>{r.description}</li>)}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </details>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <PerustePicker options={own} selected={perusteIds} onChange={setPerusteIds} legend="Lisätään omiin perusteisiin" />
            </div>
          )}
        </div>

        <DialogFooter className="items-center gap-2 border-t px-6 py-4">
          {error && <p className="mr-auto text-sm text-destructive">{error}</p>}
          {peruste && <span className="mr-auto text-sm text-muted-foreground">{!error && `Valittu ${unitIds.size}`}</span>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          {peruste && <Button onClick={save} disabled={saving || unitIds.size === 0}>{saving ? 'Lisätään...' : 'Lisää tutkintoon'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BorrowUnitsDialog;
