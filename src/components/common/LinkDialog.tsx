// The editor's link dialog (issue #60): a web address, or a link to an OSSI theme or project,
// its text, and whether it opens in a new tab.

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { internalLink, normalizeWebAddress, parseInternalLink, type InternalLinkKind } from '@/lib/internal-links';
import { matchesSearch } from '@/components/LegacyOssi/legacy-search';
import { GET_LINK_TARGETS } from '@/graphql/GetQualificationUnitParts';

export interface LinkValue {
  url: string;
  text: string;
  /** Opens in a new tab. */
  newTab: boolean;
}

type Tab = 'web' | InternalLinkKind;

interface Target {
  id: string;
  name: string;
  detail?: string;
}

interface LinkTargets {
  parts: { parts: { id: string; name: string; parentQualificationUnit: { name: string } | null }[] | null } | null;
  projects: { projects: { id: string; name: string; isActive: boolean }[] | null } | null;
}

const TargetList = ({ targets, selected, onSelect, label }: {
  targets: Target[];
  selected: string | null;
  onSelect: (target: Target) => void;
  label: string;
}) => {
  const [search, setSearch] = useState('');
  const shown = targets.filter(target => matchesSearch(search, target.name, target.detail));
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae" aria-label={`Hae: ${label}`} className="pl-9" />
      </div>
      <ul className="max-h-60 overflow-y-auto rounded-md border p-1" role="listbox" aria-label={label}>
        {shown.length === 0 && <li className="p-2 text-sm text-muted-foreground">Ei hakutuloksia.</li>}
        {shown.map(target => (
          <li key={target.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected === target.id}
              onClick={() => onSelect(target)}
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent',
                selected === target.id && 'bg-primary/10 font-medium',
              )}
            >
              <span className="min-w-0 flex-1">{target.name}</span>
              {target.detail && <span className="shrink-0 text-xs text-muted-foreground">{target.detail}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

const LinkDialog = ({ open, initial, onSave, onRemove, onClose }: {
  open: boolean;
  /** The link being edited, or the selected text for a new link. */
  initial: { url?: string; text?: string; newTab?: boolean } | null;
  onSave: (link: LinkValue) => void;
  /** Given when editing an existing link. */
  onRemove?: () => void;
  onClose: () => void;
}) => {
  const [tab, setTab] = useState<Tab>('web');
  const [address, setAddress] = useState('');
  const [target, setTarget] = useState<{ kind: InternalLinkKind; id: string } | null>(null);
  const [text, setText] = useState('');
  const [newTab, setNewTab] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery<LinkTargets>(GET_LINK_TARGETS, { skip: !open });

  useEffect(() => {
    if (!open) return;
    const internal = parseInternalLink(initial?.url);
    setTab(internal?.kind ?? 'web');
    setTarget(internal);
    setAddress(internal ? '' : initial?.url ?? '');
    setText(initial?.text ?? '');
    // New links open in a new tab by default.
    setNewTab(initial?.newTab ?? true);
    setError(null);
  }, [open, initial]);

  const themes = useMemo<Target[]>(() => (data?.parts?.parts ?? []).map(part => ({
    id: String(part.id), name: part.name, detail: part.parentQualificationUnit?.name,
  })), [data]);
  const projects = useMemo<Target[]>(() => (data?.projects?.projects ?? []).map(project => ({
    id: String(project.id), name: project.name, detail: project.isActive ? undefined : 'ei aktiivinen',
  })), [data]);

  const choose = (kind: InternalLinkKind) => (chosen: Target) => {
    // Suggest the theme's or project's name as the text, unless the user wrote one.
    const previous = [...themes, ...projects].find(t => target && t.id === target.id)?.name;
    if (!text || text === previous) setText(chosen.name);
    setTarget({ kind, id: chosen.id });
    setError(null);
  };

  const save = () => {
    let url: string | null;
    if (tab === 'web') {
      url = normalizeWebAddress(address);
      if (!url) return setError('Anna verkko-osoite, esim. https://esedu.fi');
    } else {
      if (!target || target.kind !== tab) return setError(tab === 'theme' ? 'Valitse teema.' : 'Valitse projekti.');
      url = internalLink(target.kind, target.id);
    }
    // OSSI's own links open in the same tab: in a new tab the user is not logged in.
    onSave({ url, text: text.trim() || url, newTab: tab === 'web' && newTab });
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{onRemove ? 'Muokkaa linkkiä' : 'Lisää linkki'}</DialogTitle>
          <DialogDescription>Linkki verkko-osoitteeseen tai OSSIn teemaan tai projektiin.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={value => { setTab(value as Tab); setError(null); }}>
          <TabsList className="w-full">
            <TabsTrigger value="web">Verkko-osoite</TabsTrigger>
            <TabsTrigger value="theme">OSSIn teema</TabsTrigger>
            <TabsTrigger value="project">OSSIn projekti</TabsTrigger>
          </TabsList>
          <TabsContent value="web" className="space-y-1 pt-2">
            <Label htmlFor="link-address">Osoite</Label>
            <Input id="link-address" value={address} onChange={e => setAddress(e.target.value)} placeholder="https://" autoFocus />
          </TabsContent>
          <TabsContent value="theme" className="pt-2">
            <TargetList label="Teemat" targets={themes} selected={target?.kind === 'theme' ? target.id : null} onSelect={choose('theme')} />
          </TabsContent>
          <TabsContent value="project" className="pt-2">
            <TargetList label="Projektit" targets={projects} selected={target?.kind === 'project' ? target.id : null} onSelect={choose('project')} />
          </TabsContent>
        </Tabs>

        <div className="space-y-1">
          <Label htmlFor="link-text">Linkin teksti</Label>
          <Input id="link-text" value={text} onChange={e => setText(e.target.value)} placeholder="Teksti, joka näkyy linkkinä" />
        </div>
        {tab === 'web'
          ? (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={newTab} onCheckedChange={checked => setNewTab(checked === true)} />
              Avaa uuteen välilehteen
            </label>
          )
          : <p className="text-sm text-muted-foreground">OSSIn teema tai projekti avautuu samaan välilehteen.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          {onRemove && <Button variant="ghost" className="mr-auto text-destructive hover:text-destructive" onClick={onRemove}>Poista linkki</Button>}
          <Button variant="outline" onClick={onClose}>Peruuta</Button>
          <Button onClick={save}>{onRemove ? 'Tallenna' : 'Lisää linkki'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LinkDialog;
