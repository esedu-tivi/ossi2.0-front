// The opiskelutodistus (e.g. for Kela): filled in from the study plan and the etenemissuunnitelma,
// checked and completed by the teacher, and made into a PDF. It is not saved; making one is logged.

import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { FileDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAlerts } from '@/context/use-alerts';
import { LOG_STUDY_CERTIFICATE } from '@/graphql/StudySchedule';
import { newKey } from '@/lib/study-schedule';
import { downloadCertificatePdf, type CertificateData } from '@/lib/study-schedule-pdf';

const Field = ({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) => (
  <div className="space-y-1">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

const CertificateDialog = ({ studentId, initial, onClose }: {
  studentId: string;
  /** The text filled in; the dialog is open while given. */
  initial: CertificateData | null;
  onClose: () => void;
}) => {
  return (
    <Dialog open={initial !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        {initial && <CertificateForm key={initial.date + initial.studentName} studentId={studentId} initial={initial} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
};

function CertificateForm({ studentId, initial, onClose }: { studentId: string; initial: CertificateData; onClose: () => void }) {
  const [data, setData] = useState(initial);
  const [making, setMaking] = useState(false);
  const { addAlert } = useAlerts();
  const [logCertificate] = useMutation(LOG_STUDY_CERTIFICATE);
  const set = (change: Partial<CertificateData>) => setData(d => ({ ...d, ...change }));
  const setUnit = (key: string, change: Partial<CertificateData['units'][number]>) =>
    set({ units: data.units.map(u => (u.key === key ? { ...u, ...change } : u)) });
  const unitsWithoutStatus = data.units.filter(u => u.name.trim() && !u.status.trim()).length;

  const make = async () => {
    setMaking(true);
    try {
      await downloadCertificatePdf(data);
      logCertificate({ variables: { studentId } }).catch(() => undefined);
      onClose();
    } catch (error) {
      addAlert(`PDF:n teko epäonnistui: ${error instanceof Error ? error.message : String(error)}`, 'error');
    } finally {
      setMaking(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Opiskelutodistus</DialogTitle>
        <DialogDescription>
          Tiedot on täytetty HOKSista ja etenemissuunnitelmasta. Tarkista ja täydennä ennen PDF:n tekemistä; todistusta ei tallenneta OSSIin.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
          <Field id="cert-date" label="Päiväys">
            <Input id="cert-date" type="date" value={data.date} onChange={e => e.target.value && set({ date: e.target.value })} />
          </Field>
          <Field id="cert-name" label="Opiskelija">
            <Input id="cert-name" value={data.studentName} onChange={e => set({ studentName: e.target.value })} />
          </Field>
        </div>
        <Field id="cert-intro" label="Johdanto" hint="Opintojen alkamispäivän voi tallentaa etenemissuunnitelmaan, jolloin se tulee tähän valmiiksi.">
          <Textarea id="cert-intro" rows={3} value={data.intro} onChange={e => set({ intro: e.target.value })} />
        </Field>
        <Field id="cert-progress" label="Opintojen eteneminen">
          <Textarea id="cert-progress" rows={3} value={data.progress} onChange={e => set({ progress: e.target.value })} />
        </Field>

        <fieldset className="space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Ammatilliset tutkinnon osat</legend>
          <Input aria-label="Ammatillisten tutkinnon osien otsikko" value={data.vocationalHeading} onChange={e => set({ vocationalHeading: e.target.value })} className="font-semibold" />
          <ul className="space-y-1.5">
            {data.units.map(u => (
              <li key={u.key} className="flex items-center gap-2">
                <Input aria-label="Tutkinnon osa" value={u.name} onChange={e => setUnit(u.key, { name: e.target.value })} className="h-8 flex-1" />
                <Input aria-label={`Osaamispisteet: ${u.name}`} value={u.scope} inputMode="numeric" onChange={e => setUnit(u.key, { scope: e.target.value })} className="h-8 w-16 text-right" />
                <span className="text-xs text-muted-foreground">osp</span>
                <Input aria-label={`Tilanne: ${u.name}`} value={u.status} placeholder="esim. toukokuu 2027" onChange={e => setUnit(u.key, { status: e.target.value })} className={`h-8 w-44 ${u.name.trim() && !u.status.trim() ? 'border-amber-500' : ''}`} />
                <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive" aria-label={`Poista: ${u.name || 'rivi'}`} onClick={() => set({ units: data.units.filter(x => x.key !== u.key) })}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => set({ units: [...data.units, { key: newKey('u'), name: '', scope: '', status: '' }] })}>
              <Plus className="size-4" /> Lisää tutkinnon osa
            </Button>
            {unitsWithoutStatus > 0 && (
              <p className="text-xs text-amber-800">{unitsWithoutStatus} osalta puuttuu tilanne: lisää niille rivejä etenemissuunnitelmaan tai kirjoita tilanne tähän.</p>
            )}
          </div>
        </fieldset>

        <fieldset className="space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Yhteiset tutkinnon osat</legend>
          <Input aria-label="Yhteisten tutkinnon osien otsikko" value={data.commonHeading} onChange={e => set({ commonHeading: e.target.value })} className="font-semibold" />
          <Textarea aria-label="Yhteisten tutkinnon osien tilanne, yksi asia riville" rows={3} value={data.common} placeholder={'suoritettu 21 osp\nloput 14 osp huhtikuu 2027'} onChange={e => set({ common: e.target.value })} />
          <Textarea aria-label="Lisätieto yhteisistä tutkinnon osista" rows={2} value={data.commonNote} placeholder="(Lisätieto, esim. mitkä osaamispisteet arvioidaan näytön yhteydessä)" onChange={e => set({ commonNote: e.target.value })} />
          <p className="text-xs text-muted-foreground">Yksi asia riville. Jos kenttä jää tyhjäksi, kohta jätetään todistuksesta pois.</p>
        </fieldset>

        <Field id="cert-closing" label="Loppukappale">
          <Textarea id="cert-closing" rows={2} value={data.closing} onChange={e => set({ closing: e.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="cert-place" label="Paikka">
            <Input id="cert-place" value={data.place} onChange={e => set({ place: e.target.value })} />
          </Field>
          <Field id="cert-signer" label="Allekirjoittaja">
            <Input id="cert-signer" value={data.signerName} onChange={e => set({ signerName: e.target.value })} />
          </Field>
          <Field id="cert-title" label="Tehtävänimike">
            <Input id="cert-title" value={data.signerTitle} onChange={e => set({ signerTitle: e.target.value })} />
          </Field>
          <Field id="cert-phone" label="Puhelin" hint="Oman profiilin puhelinnumero täytetään valmiiksi.">
            <Input id="cert-phone" value={data.signerPhone} onChange={e => set({ signerPhone: e.target.value })} />
          </Field>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Peruuta</Button>
        <Button type="button" onClick={make} disabled={making || !data.studentName.trim()}>
          <FileDown className="size-4" /> {making ? 'Tehdään…' : 'Lataa PDF'}
        </Button>
      </DialogFooter>
    </>
  );
}

export default CertificateDialog;
