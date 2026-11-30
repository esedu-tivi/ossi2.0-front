// Imports projects from the old OSSI into a theme (transition period). Projects of the
// old unit with the same name as the theme's unit are offered first. A project that is
// already in OSSI 2 (same name) is only linked to the theme.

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
import { GET_LEGACY_PROJECTS, IMPORT_LEGACY_PROJECTS } from '@/graphql/LegacyOssi';
import { matchesSearch } from './legacy-search';

interface LegacyProject {
  id: number;
  name: string;
  active: boolean;
  maxDays: number | null;
  excerpt: string;
  hasMaterials: boolean;
  attachments: number;
  skills: string[];
  legacyUnitNames: string[];
  suggested: boolean;
  existingProjectId: number | null;
  alreadyLinked: boolean;
}

const LegacyProjectsDialog = ({ open, part, onClose, onSaved }: {
  open: boolean;
  part: { id: string | number; name: string; unitName: string | null };
  onClose: () => void;
  onSaved: (message: string) => void;
}) => {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { data, loading, error: loadError, refetch } = useQuery<{
    legacyProjects: { success: boolean; message: string | null; projects: LegacyProject[] | null };
  }>(GET_LEGACY_PROJECTS, { variables: { partId: String(part.id) }, skip: !open, fetchPolicy: 'network-only' });
  const [importProjects, { loading: saving }] = useMutation(IMPORT_LEGACY_PROJECTS);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setShowAll(false);
    setShowInactive(false);
    setSelected(new Set());
    setError(null);
  }, [open]);

  const response = data?.legacyProjects;
  const all = response?.projects ?? [];
  const suggestedCount = all.filter(p => p.suggested).length;
  // Without suggestions (e.g. a theme without a unit) every project is shown.
  const allShown = showAll || suggestedCount === 0;
  const projects = all.filter(p =>
    (allShown || p.suggested)
    && (showInactive || p.active || selected.has(p.id))
    && matchesSearch(search, p.name, p.excerpt, ...p.skills));

  const toggle = (id: number, checked: boolean) => setSelected(prev => {
    const next = new Set(prev);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refetch({ partId: String(part.id), fresh: true });
    } finally {
      setRefreshing(false);
    }
  };

  const save = async () => {
    setError(null);
    try {
      const { data: result } = await importProjects({ variables: { partId: String(part.id), projectIds: [...selected].map(String) } });
      const r = result?.importLegacyProjects;
      if (!r?.success) return setError(r?.message ?? 'Tuonti epäonnistui.');
      const parts = [`Teemaan lisättiin ${r.linkedProjects} projektia`];
      if (r.createdProjects > 0) parts.push(`uusia ${r.createdProjects}`);
      if (r.competenceLinks > 0) parts.push(`osaamisliitoksia ${r.competenceLinks}`);
      onSaved(`${parts.join(', ')}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Tuo projekteja vanhasta OSSIsta</DialogTitle>
          <DialogDescription>
            Valitut projektit lisätään teemaan <strong>{part.name}</strong>.
            {part.unitName && <> Ensin näytetään tutkinnon osan {part.unitName} projektit.</>}
            {' '}Uusiin projekteihin liitetään osaamiset, joiden teksti on sama tai lähes sama kuin vanhassa OSSIssa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 border-b bg-muted/40 px-6 py-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae projektia" aria-label="Hae projektia" className="pl-9" />
            </div>
            <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing || loading} title="Hae vanhan OSSIn projektit uudelleen">
              <RefreshCw className={refreshing ? 'animate-spin' : undefined} /> Hae uudelleen
            </Button>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {suggestedCount > 0 && (
              <label className="flex items-center gap-2">
                <Checkbox checked={showAll} onCheckedChange={c => setShowAll(c === true)} />
                Näytä kaikkien tutkinnon osien projektit
              </label>
            )}
            <label className="flex items-center gap-2">
              <Checkbox checked={showInactive} onCheckedChange={c => setShowInactive(c === true)} />
              Näytä myös ei-aktiiviset
            </label>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {loading && <p className="text-sm text-muted-foreground">Haetaan projekteja vanhasta OSSIsta...</p>}
          {loadError && <p className="text-sm text-destructive">Haku epäonnistui: {loadError.message}</p>}
          {response && !response.success && <p className="text-sm text-destructive">{response.message ?? 'Haku epäonnistui.'}</p>}
          {!loading && response?.success && projects.length === 0 && <p className="text-sm text-muted-foreground">Ei projekteja.</p>}
          <ul className="space-y-1">
            {projects.map(project => (
              <li key={project.id} className="rounded-md border px-3 py-2">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id={`legacy-project-${project.id}`}
                    className="mt-1"
                    disabled={project.alreadyLinked}
                    checked={project.alreadyLinked || selected.has(project.id)}
                    onCheckedChange={checked => toggle(project.id, checked === true)}
                  />
                  <details className="min-w-0 flex-1">
                    <summary className="cursor-pointer">
                      <label htmlFor={`legacy-project-${project.id}`} className="font-medium">{project.name}</label>
                      <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                        {project.alreadyLinked && <Badge variant="secondary">Jo tässä teemassa</Badge>}
                        {!project.alreadyLinked && project.existingProjectId && <Badge variant="outline">On jo OSSI 2:ssa, liitetään</Badge>}
                        {!project.active && <Badge variant="outline">Ei aktiivinen</Badge>}
                        {project.attachments > 0 && <Badge variant="outline">{project.attachments} liitettä, ei tuoda</Badge>}
                      </span>
                    </summary>
                    <div className="mt-2 space-y-2 text-sm">
                      {project.excerpt && <p className="text-muted-foreground">{project.excerpt}</p>}
                      {project.legacyUnitNames.length > 0 && <p><span className="font-medium">Vanha tutkinnon osa:</span> {project.legacyUnitNames.join(', ')}</p>}
                      {project.skills.length > 0 && (
                        <div>
                          <div className="font-medium">Osaamiset vanhassa OSSIssa</div>
                          <ul className="list-disc pl-5">{project.skills.map(skill => <li key={skill}>{skill}</li>)}</ul>
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <DialogFooter className="items-center gap-2 border-t px-6 py-4">
          {error
            ? <p className="mr-auto text-sm text-destructive">{error}</p>
            : <span className="mr-auto text-sm text-muted-foreground">Valittu {selected.size}</span>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          <Button onClick={save} disabled={saving || selected.size === 0}>{saving ? 'Tuodaan...' : 'Tuo teemaan'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LegacyProjectsDialog;
