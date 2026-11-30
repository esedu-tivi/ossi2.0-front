// Create or edit a paikallisesti tarjottava tutkinnon osa: name, scope, the perusteet
// it is offered in, and its osaamisryhmät with ammattitaitovaatimukset.

import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GET_QUALIFICATIONS } from '@/graphql/GetQualifications';
import {
  CREATE_LOCAL_QUALIFICATION_UNIT,
  GET_LOCAL_QUALIFICATION_UNIT,
  UPDATE_LOCAL_QUALIFICATION_UNIT,
} from '@/graphql/QualificationMutations';
import PerustePicker from './PerustePicker';
import { defaultPerusteIds, sameQualification, type PerusteOption } from './qualification-status';

interface RequirementRow { key: number; id: string | null; description: string }
interface GroupRow { key: number; id: string | null; title: string; requirements: RequirementRow[] }

interface LocalUnitDialogProps {
  open: boolean;
  /** The peruste whose page the dialog was opened from. */
  qualification: { id: number; educationCode: string | null };
  /** Unit to edit; null creates a new one. */
  unitId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

let keySeq = 0;
const nextKey = () => ++keySeq;
const emptyRequirement = (): RequirementRow => ({ key: nextKey(), id: null, description: '' });
const emptyGroup = (): GroupRow => ({ key: nextKey(), id: null, title: '', requirements: [emptyRequirement()] });

/** Lines of pasted text without list markers ("•", "-", "1."). */
const pastedLines = (text: string) =>
  text.split(/\r?\n/).map(line => line.replace(/^\s*(?:[•\-*–]|\d+[.)])\s*/, '').trim()).filter(Boolean);

const LocalUnitDialog = ({ open, qualification, unitId, onClose, onSaved }: LocalUnitDialogProps) => {
  const editing = unitId !== null;
  const { data: perusteData } = useQuery<{ qualifications: PerusteOption[] }>(GET_QUALIFICATIONS, { skip: !open });
  const { data: unitData, loading: unitLoading } = useQuery(GET_LOCAL_QUALIFICATION_UNIT, {
    variables: { id: String(unitId) },
    skip: !open || !editing,
    fetchPolicy: 'network-only',
  });
  const [createUnit, { loading: creating }] = useMutation(CREATE_LOCAL_QUALIFICATION_UNIT);
  const [updateUnit, { loading: updating }] = useMutation(UPDATE_LOCAL_QUALIFICATION_UNIT);
  const saving = creating || updating;

  const [name, setName] = useState('');
  const [scope, setScope] = useState('');
  const [perusteIds, setPerusteIds] = useState<Set<number>>(new Set());
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Perusteet of the same qualification (every version).
  const perusteet = sameQualification(perusteData?.qualifications ?? [], qualification);

  // New unit: offered in every version of the qualification that is not expired.
  useEffect(() => {
    if (!open || editing) return;
    setName('');
    setScope('');
    setGroups([emptyGroup()]);
    setError(null);
    setPerusteIds(new Set([qualification.id]));
  }, [open, editing, qualification.id]);

  useEffect(() => {
    if (!open || editing || !perusteData) return;
    setPerusteIds(defaultPerusteIds(perusteet, qualification.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the list arrives
  }, [open, editing, perusteData]);

  useEffect(() => {
    const unit = unitData?.qualificationUnit;
    if (!open || !editing || !unit) return;
    setName(unit.name ?? '');
    setScope(unit.scope != null ? String(unit.scope) : '');
    setPerusteIds(new Set(unit.qualificationIds ?? []));
    setGroups(unit.competenceRequirementGroups.map((g: { id: number; title: string; requirements: { id: number; description: string }[] }) => ({
      key: nextKey(),
      id: String(g.id),
      title: g.title ?? '',
      requirements: g.requirements.map(r => ({ key: nextKey(), id: String(r.id), description: r.description ?? '' })),
    })));
    setError(null);
  }, [open, editing, unitData]);

  const updateGroup = (key: number, change: (group: GroupRow) => GroupRow) =>
    setGroups(prev => prev.map(g => g.key === key ? change(g) : g));
  const moveGroup = (index: number, delta: number) => setGroups(prev => {
    const next = [...prev];
    const [moved] = next.splice(index, 1);
    next.splice(index + delta, 0, moved);
    return next;
  });

  const onRequirementPaste = (group: GroupRow, row: RequirementRow, event: React.ClipboardEvent<HTMLInputElement>) => {
    const lines = pastedLines(event.clipboardData.getData('text'));
    if (lines.length < 2) return;
    event.preventDefault();
    updateGroup(group.key, g => {
      const index = g.requirements.findIndex(r => r.key === row.key);
      const first = { ...row, description: (row.description ? `${row.description} ` : '') + lines[0] };
      const rest = lines.slice(1).map(description => ({ key: nextKey(), id: null, description }));
      return { ...g, requirements: [...g.requirements.slice(0, index), first, ...rest, ...g.requirements.slice(index + 1)] };
    });
  };

  const save = async () => {
    setError(null);
    const cleaned = groups
      .map(g => ({ ...g, title: g.title.trim(), requirements: g.requirements.filter(r => r.description.trim()) }))
      .filter(g => g.title || g.requirements.length);
    if (!name.trim()) return setError('Anna tutkinnon osan nimi.');
    if (perusteIds.size === 0) return setError('Valitse vähintään yksi peruste.');
    if (cleaned.length === 0) return setError('Lisää vähintään yksi osaamisryhmä ja sille ammattitaitovaatimukset.');
    const invalid = cleaned.find(g => !g.title || g.requirements.length === 0);
    if (invalid) return setError(invalid.title ? `Osaamisryhmällä "${invalid.title}" ei ole ammattitaitovaatimuksia.` : 'Anna jokaiselle osaamisryhmälle otsikko.');

    const unit = {
      name: name.trim(),
      scope: scope.trim() === '' ? null : Number(scope),
      qualificationIds: [...perusteIds].map(String),
      groups: cleaned.map(g => ({
        id: g.id,
        title: g.title,
        requirements: g.requirements.map(r => ({ id: r.id, description: r.description.trim() })),
      })),
    };
    try {
      const { data } = editing
        ? await updateUnit({ variables: { id: String(unitId), unit } })
        : await createUnit({ variables: { unit } });
      const response = editing ? data?.updateLocalQualificationUnit : data?.createLocalQualificationUnit;
      if (!response?.success) return setError(response?.message ?? 'Tallennus epäonnistui.');
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{editing ? 'Muokkaa paikallista tutkinnon osaa' : 'Uusi paikallinen tutkinnon osa'}</DialogTitle>
          <DialogDescription>
            Paikallisesti tarjottava tutkinnon osa ja sen ammattitaitovaatimukset. Osan voi valita HOKSiin, teemoihin ja
            harjoittelujaksoihin, ja sen osaamisia voi liittää projekteihin.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {editing && unitLoading ? <p className="text-sm text-muted-foreground">Ladataan...</p> : (
            <>
              <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                <div className="space-y-1">
                  <Label htmlFor="local-unit-name">Nimi</Label>
                  <Input id="local-unit-name" value={name} maxLength={128} onChange={e => setName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="local-unit-scope">Laajuus (osp)</Label>
                  <Input id="local-unit-scope" type="number" min={0} value={scope} onChange={e => setScope(e.target.value)} />
                </div>
              </div>

              <PerustePicker options={perusteet} selected={perusteIds} onChange={setPerusteIds} />

              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-medium">Ammattitaitovaatimukset</h3>
                  <p className="text-xs text-muted-foreground">
                    Ryhmittele vaatimukset osaamisryhmiin (esim. "Opiskelija suunnittelee työnsä"). Voit liittää usean
                    rivin kerralla vaatimuskenttään, jolloin jokaisesta rivistä tulee oma vaatimus.
                    {editing && ' Poistetut vaatimukset poistuvat myös projekteista, joihin ne on liitetty.'}
                  </p>
                </div>

                {groups.map((group, groupIndex) => (
                  <div key={group.key} className="space-y-2 rounded-md border p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={group.title}
                        maxLength={128}
                        placeholder="Osaamisryhmän otsikko"
                        aria-label={`Osaamisryhmän ${groupIndex + 1} otsikko`}
                        onChange={e => updateGroup(group.key, g => ({ ...g, title: e.target.value }))}
                        className="font-medium"
                      />
                      <Button type="button" variant="ghost" size="icon-sm" disabled={groupIndex === 0} aria-label="Siirrä ylös" onClick={() => moveGroup(groupIndex, -1)}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" disabled={groupIndex === groups.length - 1} aria-label="Siirrä alas" onClick={() => moveGroup(groupIndex, 1)}>
                        <ArrowDown />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Poista osaamisryhmä" title="Poista osaamisryhmä"
                        onClick={() => setGroups(prev => prev.filter(g => g.key !== group.key))}>
                        <X />
                      </Button>
                    </div>
                    <ul className="space-y-1.5 pl-4">
                      {group.requirements.map((row, rowIndex) => (
                        <li key={row.key} className="flex items-center gap-2">
                          <span className="text-muted-foreground" aria-hidden>•</span>
                          <Input
                            value={row.description}
                            maxLength={1024}
                            placeholder="Opiskelija osaa..."
                            aria-label={`Osaamisryhmän ${groupIndex + 1} vaatimus ${rowIndex + 1}`}
                            onChange={e => updateGroup(group.key, g => ({
                              ...g, requirements: g.requirements.map(r => r.key === row.key ? { ...r, description: e.target.value } : r),
                            }))}
                            onPaste={e => onRequirementPaste(group, row, e)}
                          />
                          <Button type="button" variant="ghost" size="icon-sm" aria-label="Poista vaatimus"
                            onClick={() => updateGroup(group.key, g => ({ ...g, requirements: g.requirements.filter(r => r.key !== row.key) }))}>
                            <X />
                          </Button>
                        </li>
                      ))}
                    </ul>
                    <Button type="button" variant="link" size="sm" className="px-0"
                      onClick={() => updateGroup(group.key, g => ({ ...g, requirements: [...g.requirements, emptyRequirement()] }))}>
                      <Plus /> Lisää ammattitaitovaatimus
                    </Button>
                  </div>
                ))}

                <Button type="button" variant="outline" size="sm" onClick={() => setGroups(prev => [...prev, emptyGroup()])}>
                  <Plus /> Lisää osaamisryhmä
                </Button>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="items-center gap-2 border-t px-6 py-4">
          {error && <p className="mr-auto text-sm text-destructive">{error}</p>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          <Button onClick={save} disabled={saving || (editing && unitLoading)}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LocalUnitDialog;
