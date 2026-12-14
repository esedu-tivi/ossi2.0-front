// Ylläpito > Ulkoiset palvelut: services that users open from OSSI's menu, signed in by a launch
// token (e.g. the TVP-simulaattori). An admin adds one without code changes and gives its maker the
// setup instructions; the service checks the tokens with OSSI's public key.

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { BookOpen, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useAlerts } from '@/context/use-alerts';
import { ADD_SERVICE, GET_ALL_SERVICES, REMOVE_SERVICE, UPDATE_SERVICE } from '@/graphql/ExternalServices';
import { ServiceIcon, SERVICE_ICONS } from './icons';
import { launchPath } from './launch';
import SetupInstructions, { type ServiceSetup } from './SetupInstructions';

export interface ExternalService {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  launchUrl: string;
  forStudents: boolean;
  forStaff: boolean;
  icon: string;
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: { id: string; firstName: string | null; lastName: string | null } | null;
}

type Draft = Omit<ExternalService, 'id' | 'updatedAt' | 'updatedBy' | 'description'> & { description: string };

const EMPTY: Draft = { slug: '', name: '', description: '', launchUrl: '', forStudents: true, forStaff: true, icon: 'globe', enabled: true };

/** A tunniste from a name: "TVP-simulaattori" → "tvp-simulaattori". */
export const slugify = (name: string) => name.trim().toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const audience = (s: Pick<ExternalService, 'forStudents' | 'forStaff'>) =>
  s.forStudents && s.forStaff ? 'Opiskelijat ja henkilökunta' : s.forStudents ? 'Opiskelijat' : s.forStaff ? 'Henkilökunta' : 'Ei kenellekään';

type Response = { success: boolean; message?: string | null };

function ServiceDialog({ initial, onSave, onClose, saving }: { initial: ExternalService | null; onSave: (d: Draft) => void; onClose: () => void; saving: boolean }) {
  const [draft, setDraft] = useState<Draft>(initial ? { ...initial, description: initial.description ?? '' } : EMPTY);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const set = (change: Partial<Draft>) => setDraft(d => ({ ...d, ...change }));
  const valid = draft.name.trim() !== '' && /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(draft.slug) && draft.launchUrl.includes('{token}');
  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? `Muokkaa: ${initial.name}` : 'Uusi ulkoinen palvelu'}</DialogTitle>
          <DialogDescription>Palvelu näkyy valikossa valituille käyttäjille, ja OSSI kirjaa heidät siihen sisään.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="service-name">Nimi</Label>
            <Input id="service-name" value={draft.name} maxLength={100} placeholder="Esim. TVP-simulaattori"
              onChange={e => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="service-slug">Tunniste</Label>
            <Input id="service-slug" value={draft.slug} maxLength={60} className="font-mono"
              onChange={e => { setSlugTouched(true); set({ slug: e.target.value.toLowerCase() }); }} />
            <p className="text-xs text-muted-foreground">
              Pienet kirjaimet, numerot ja väliviivat. Palvelu tunnistaa tokenit tästä, joten muutos vaatii muutoksen myös palvelun asetuksiin.
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="service-url">Palvelun osoite</Label>
            <Input id="service-url" value={draft.launchUrl} maxLength={500} className="font-mono" placeholder="https://palvelu.esedu.fi/#/ossi?launch={token}"
              onChange={e => set({ launchUrl: e.target.value })} />
            <p className="text-xs text-muted-foreground">Kohtaan {'{token}'} tulee kirjautumistoken.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="service-description">Kuvaus (valinnainen)</Label>
            <Input id="service-description" value={draft.description} maxLength={300} onChange={e => set({ description: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="service-icon">Kuvake</Label>
            <Select value={draft.icon} onValueChange={icon => set({ icon })}>
              <SelectTrigger id="service-icon" className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SERVICE_ICONS.map(({ id, label }) => (
                  <SelectItem key={id} value={id}><ServiceIcon icon={id} /> {label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm"><Switch checked={draft.forStudents} onCheckedChange={forStudents => set({ forStudents })} /> Opiskelijat</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={draft.forStaff} onCheckedChange={forStaff => set({ forStaff })} /> Henkilökunta</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={draft.enabled} onCheckedChange={enabled => set({ enabled })} /> Käytössä</label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Peruuta</Button>
          <Button onClick={() => onSave(draft)} disabled={!valid || saving}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ExternalServicesPage() {
  const { addAlert } = useAlerts();
  const { data, loading, error } = useQuery<{
    allExternalServices: { success: boolean; message: string | null; services: ExternalService[] | null };
    externalServiceSetup: { success: boolean; setup: ServiceSetup | null };
  }>(GET_ALL_SERVICES, { fetchPolicy: 'cache-and-network' });
  const refetch = { refetchQueries: ['AllExternalServices', 'ExternalServicesMenu'], awaitRefetchQueries: true };
  const [addService, { loading: adding }] = useMutation<{ addExternalService: Response }>(ADD_SERVICE, refetch);
  const [updateService, { loading: updating }] = useMutation<{ updateExternalService: Response }>(UPDATE_SERVICE, refetch);
  const [removeService] = useMutation<{ removeExternalService: Response }>(REMOVE_SERVICE, refetch);
  const [editing, setEditing] = useState<ExternalService | 'new' | null>(null);
  const [removing, setRemoving] = useState<ExternalService | null>(null);
  const [instructions, setInstructions] = useState<ExternalService | null>(null);

  const services = data?.allExternalServices?.services ?? [];
  // Without PUBLIC_URL on the server (dev), the address the admin uses is OSSI's.
  const raw = data?.externalServiceSetup?.setup ?? null;
  const setup = raw && !raw.ossiUrl
    ? { ...raw, ossiUrl: window.location.origin, jwksUrl: `${window.location.origin}${raw.jwksUrl}` }
    : raw;

  const save = async (draft: Draft) => {
    // Only the form's fields: the input type refuses id, updatedBy and the like.
    const { slug, name, description, launchUrl, forStudents, forStaff, icon, enabled } = draft;
    const service = { slug, name, description: description.trim() || null, launchUrl, forStudents, forStaff, icon, enabled };
    try {
      const result = editing === 'new' || !editing
        ? (await addService({ variables: { service } })).data?.addExternalService
        : (await updateService({ variables: { id: editing.id, service } })).data?.updateExternalService;
      if (result?.success) {
        addAlert(`${draft.name} tallennettu.`, 'success');
        setEditing(null);
      } else addAlert(result?.message ?? 'Tallennus epäonnistui.', 'error');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const remove = async (service: ExternalService) => {
    setRemoving(null);
    const result = (await removeService({ variables: { id: service.id } }).catch(() => null))?.data?.removeExternalService;
    addAlert(result?.success ? `${service.name} poistettu.` : result?.message ?? 'Poisto epäonnistui.', result?.success ? 'success' : 'error');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><ExternalLink className="size-6" /> Ulkoiset palvelut</h1>
          <p className="text-sm text-muted-foreground">
            Palvelut, joihin käyttäjät kirjautuvat OSSIn kautta valikosta. Palvelun tekijä saa asennusohjeen palvelun kohdalta.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}><Plus /> Uusi palvelu</Button>
      </div>

      {error && <p className="text-destructive">Haku epäonnistui: {error.message}</p>}
      {data && !data.allExternalServices.success && <p className="text-destructive">{data.allExternalServices.message}</p>}
      {loading && !data && <p className="text-muted-foreground">Ladataan...</p>}
      {data?.allExternalServices.success && services.length === 0 && (
        <p className="text-muted-foreground">Ulkoisia palveluita ei ole vielä lisätty.</p>
      )}

      {services.map(service => (
        <Card key={service.id} className="gap-2">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ServiceIcon icon={service.icon} className="size-5" /> {service.name}
              {!service.enabled && <Badge variant="secondary">Pois käytöstä</Badge>}
            </CardTitle>
            <div className="flex flex-wrap gap-1">
              <Button variant="outline" size="sm" onClick={() => setInstructions(service)} disabled={!setup}><BookOpen /> Asennusohje</Button>
              <Button variant="outline" size="sm" onClick={() => setEditing(service)} aria-label={`Muokkaa: ${service.name}`}><Pencil /> Muokkaa</Button>
              <Button variant="ghost" size="sm" onClick={() => setRemoving(service)} aria-label={`Poista: ${service.name}`}><Trash2 /></Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {service.description && <p>{service.description}</p>}
            <p><span className="text-muted-foreground">Tunniste:</span> <code>{service.slug}</code> · <span className="text-muted-foreground">Näkyy:</span> {audience(service)}</p>
            <p className="break-all"><span className="text-muted-foreground">Osoite:</span> <code>{service.launchUrl}</code></p>
            <p><span className="text-muted-foreground">Kirjautumispainikkeen osoite:</span> <code>{setup ? `${setup.ossiUrl}${launchPath(service.slug)}` : launchPath(service.slug)}</code></p>
          </CardContent>
        </Card>
      ))}

      {editing && <ServiceDialog initial={editing === 'new' ? null : editing} onSave={save} onClose={() => setEditing(null)} saving={adding || updating} />}

      {instructions && setup && (
        <Dialog open onOpenChange={open => !open && setInstructions(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle>Asennusohje: {instructions.name}</DialogTitle>
              <DialogDescription>Anna tämä palvelun tekijälle tai ylläpitäjälle.</DialogDescription>
            </DialogHeader>
            <SetupInstructions slug={instructions.slug} launchUrl={instructions.launchUrl} setup={setup} />
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Poistetaanko ${removing?.name ?? ''}?`}
        description="Palvelu poistuu valikosta, eikä siihen voi enää kirjautua OSSIn kautta. Palvelun omat tiedot säilyvät palvelussa."
        confirmText="Poista"
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
