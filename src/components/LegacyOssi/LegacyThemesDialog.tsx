// Imports old OSSI theme days (teemapäivät) as themes of an OSSI 2 unit (transition
// period). Theme days of the old unit with the same name are offered first.

import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { RefreshCw, Search } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GET_QUALIFICATION_UNITS } from '@/graphql/GetQualificationUnits';
import { GET_LEGACY_THEME_DAYS, IMPORT_LEGACY_THEME_DAYS } from '@/graphql/LegacyOssi';
import { matchesSearch } from './legacy-search';

interface LegacyThemeDay {
  id: number;
  name: string;
  suggested: boolean;
  legacyUnitName: string | null;
  legacyCurriculumName: string | null;
  excerpt: string;
  hasMaterials: boolean;
  attachments: number;
  existingPartId: number | null;
}

const LegacyThemesDialog = ({ open, onClose, onSaved }: {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) => {
  const [unitId, setUnitId] = useState('');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { data: unitData } = useQuery<{ units: { units: { id: string; name: string; isActive: boolean | null }[] | null } }>(
    GET_QUALIFICATION_UNITS, { skip: !open });
  const { data, loading, error: loadError, refetch } = useQuery<{
    legacyThemeDays: { success: boolean; message: string | null; themeDays: LegacyThemeDay[] | null };
  }>(GET_LEGACY_THEME_DAYS, { variables: { unitId }, skip: !open || !unitId, fetchPolicy: 'network-only' });
  const [importThemes, { loading: saving }] = useMutation(IMPORT_LEGACY_THEME_DAYS);

  useEffect(() => {
    if (!open) return;
    setUnitId('');
    setSearch('');
    setShowAll(false);
    setSelected(new Set());
    setError(null);
  }, [open]);

  const units = [...(unitData?.units?.units ?? [])]
    .filter(unit => unit.isActive !== false)
    .sort((a, b) => a.name.localeCompare(b.name, 'fi'));
  const unitName = units.find(unit => String(unit.id) === unitId)?.name;

  const response = data?.legacyThemeDays;
  const all = unitId ? response?.themeDays ?? [] : [];
  const suggestedCount = all.filter(day => day.suggested).length;
  const allShown = showAll || suggestedCount === 0;
  const themeDays = all.filter(day =>
    (allShown || day.suggested || selected.has(day.id))
    && matchesSearch(search, day.name, day.excerpt, day.legacyUnitName));

  const chooseUnit = (id: string) => {
    setUnitId(id);
    setSelected(new Set());
    setShowAll(false);
    setError(null);
  };

  const toggle = (id: number, checked: boolean) => setSelected(prev => {
    const next = new Set(prev);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refetch({ unitId, fresh: true });
    } finally {
      setRefreshing(false);
    }
  };

  const save = async () => {
    setError(null);
    try {
      const { data: result } = await importThemes({ variables: { unitId, themeDayIds: [...selected].map(String) } });
      const r = result?.importLegacyThemeDays;
      if (!r?.success) return setError(r?.message ?? 'Tuonti epäonnistui.');
      onSaved(`Tutkinnon osaan ${unitName ?? ''} tuotiin ${r.createdThemes} teemaa.`
        + (r.skippedThemes > 0 ? ` ${r.skippedThemes} oli jo olemassa.` : ''));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Tuo teemoja vanhasta OSSIsta</DialogTitle>
          <DialogDescription>
            Vanhan OSSIn teemapäivät tuodaan teemoiksi valittuun tutkinnon osaan kuvauksineen ja materiaaleineen.
            Projektit liitetään teemaan sen jälkeen teeman sivulta.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 border-b bg-muted/40 px-6 py-3">
          <div className="space-y-1">
            <Label htmlFor="legacy-unit">Tutkinnon osa OSSI 2:ssa</Label>
            <Select value={unitId} onValueChange={chooseUnit}>
              <SelectTrigger id="legacy-unit" className="w-full bg-background">
                <SelectValue placeholder="Valitse tutkinnon osa" />
              </SelectTrigger>
              <SelectContent>
                {units.map(unit => <SelectItem key={unit.id} value={String(unit.id)}>{unit.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {unitId && (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae teemaa" aria-label="Hae teemaa" className="bg-background pl-9" />
                </div>
                <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing || loading} title="Hae vanhan OSSIn teemat uudelleen">
                  <RefreshCw className={refreshing ? 'animate-spin' : undefined} /> Hae uudelleen
                </Button>
              </div>
              {suggestedCount > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={showAll} onCheckedChange={c => setShowAll(c === true)} />
                  Näytä kaikkien tutkinnon osien teemat
                </label>
              )}
            </>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {!unitId && <p className="text-sm text-muted-foreground">Valitse ensin tutkinnon osa, johon teemat tuodaan.</p>}
          {unitId && loading && <p className="text-sm text-muted-foreground">Haetaan teemoja vanhasta OSSIsta...</p>}
          {loadError && <p className="text-sm text-destructive">Haku epäonnistui: {loadError.message}</p>}
          {unitId && response && !response.success && <p className="text-sm text-destructive">{response.message ?? 'Haku epäonnistui.'}</p>}
          {unitId && !loading && response?.success && themeDays.length === 0 && <p className="text-sm text-muted-foreground">Ei teemoja.</p>}
          <ul className="space-y-1">
            {themeDays.map(day => {
              const exists = day.existingPartId != null;
              return (
                <li key={day.id} className="rounded-md border px-3 py-2">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id={`legacy-theme-${day.id}`}
                      className="mt-1"
                      disabled={exists}
                      checked={exists || selected.has(day.id)}
                      onCheckedChange={checked => toggle(day.id, checked === true)}
                    />
                    <details className="min-w-0 flex-1">
                      <summary className="cursor-pointer">
                        <label htmlFor={`legacy-theme-${day.id}`} className="font-medium">{day.name}</label>
                        <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                          {exists && <Badge variant="secondary">Jo tuotu</Badge>}
                          {day.attachments > 0 && <Badge variant="outline">{day.attachments} liitettä, ei tuoda</Badge>}
                        </span>
                        {!day.suggested && day.legacyUnitName && (
                          <span className="block text-xs text-muted-foreground">{day.legacyUnitName}{day.legacyCurriculumName ? ` · ${day.legacyCurriculumName}` : ''}</span>
                        )}
                      </summary>
                      {day.excerpt && <p className="mt-2 text-sm text-muted-foreground">{day.excerpt}</p>}
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <DialogFooter className="items-center gap-2 border-t px-6 py-4">
          {error
            ? <p className="mr-auto text-sm text-destructive">{error}</p>
            : <span className="mr-auto text-sm text-muted-foreground">Valittu {selected.size}</span>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          <Button onClick={save} disabled={saving || !unitId || selected.size === 0}>{saving ? 'Tuodaan...' : 'Tuo teemat'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LegacyThemesDialog;
