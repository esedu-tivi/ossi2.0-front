// A student's etenemissuunnitelma for a teacher (StudentInfo > Etenemissuunnitelma): a start
// computed from the HOKS's projects and their durations, completed by hand, saved, and made into
// a PDF. The opiskelutodistus is made here too.

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Calculator, FileDown, FileText, Plus, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAlerts } from '@/context/use-alerts';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { Link } from 'react-router-dom';
import { GET_MY_ID } from '@/graphql/TeacherSettings';
import {
  GET_SIGNER, GET_STUDY_SCHEDULE_DATA, REMOVE_STUDY_SCHEDULE, SAVE_STUDY_SCHEDULE,
} from '@/graphql/StudySchedule';
import { schoolDaysSince } from '@/lib/project-schedule';
import {
  computeSchedule, draftRows, fiDate, newRow, nextSchoolDay, schoolYear, schoolYearsWithoutHolidays, today, unitEnds,
  type DraftProgress, type DraftUnit, type ProjectStatus, type ScheduleBreak, type ScheduleDraft, type ScheduleRow,
} from '@/lib/study-schedule';
import { downloadSchedulePdf, type CertificateData } from '@/lib/study-schedule-pdf';
import BreaksEditor from './BreaksEditor';
import CertificateDialog from './CertificateDialog';
import ScheduleTable from './ScheduleTable';
import { certificateDefaults } from './certificate';

interface SavedSchedule {
  title: string;
  startDate: string;
  studiesStartDate: string | null;
  rows: (Omit<ScheduleRow, 'projectId' | 'unitId'> & { projectId: string | null; unitId: string | null; __typename?: string })[];
  breaks: (ScheduleBreak & { __typename?: string })[];
  notes: string;
  updatedAt: string;
  updatedBy: { id: string; firstName: string; lastName: string } | null;
}

interface Unit extends DraftUnit {
  id: string;
  scope?: number | null;
}

interface Data {
  studySchedule: { success: boolean; message?: string | null; schedule: SavedSchedule | null } | null;
  student: {
    student: {
      id: string;
      firstName: string;
      lastName: string;
      groupId?: string | null;
      studyingQualification?: { id: string; name?: string | null } | null;
      studyingQualificationTitle?: { id: string; name?: string | null } | null;
      assignedQualificationUnits?: Unit[] | null;
      assignedProjects?: { projectId?: string | null; projectStatus?: ProjectStatus | null; startDate?: string | null }[] | null;
    } | null;
  } | null;
  studentCompetences: { competences: { competenceRequirementId: string }[] | null; unitCompletions: { qualificationUnitId: string }[] | null } | null;
  internships: { internships: { id: string; startDate?: string | null; endDate?: string | null; workplace?: { name: string } | null }[] | null } | null;
}

const helsinkiDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });

/** What is saved and compared: the plan without GraphQL's type names. */
function toDraft(saved: SavedSchedule): ScheduleDraft {
  return {
    title: saved.title,
    startDate: saved.startDate,
    studiesStartDate: saved.studiesStartDate ?? null,
    rows: saved.rows.map(r => ({
      key: r.key, kind: r.kind, projectId: r.projectId != null ? String(r.projectId) : null, unitId: r.unitId != null ? String(r.unitId) : null,
      theme: r.theme, label: r.label, days: r.days, note: r.note,
    })),
    breaks: saved.breaks.map(b => ({ key: b.key, label: b.label, start: b.start, end: b.end })),
    notes: saved.notes ?? '',
  };
}

const snapshot = (draft: ScheduleDraft | null) => JSON.stringify(draft);

const StudyScheduleTab = ({ studentId }: { studentId: string }) => {
  const { addAlert } = useAlerts();
  const { data, loading, error } = useQuery<Data>(GET_STUDY_SCHEDULE_DATA, { variables: { studentId }, fetchPolicy: 'cache-and-network' });
  const { data: me } = useQuery(GET_MY_ID);
  const myId = me?.me?.user?.id as string | undefined;
  const { data: signerData } = useQuery(GET_SIGNER, { variables: { userId: myId }, skip: !myId });
  const { holidays, loaded: holidaysLoaded } = useSchoolHolidays();
  const { isAdmin } = useTeacherRole();
  const [saveSchedule, { loading: saving }] = useMutation(SAVE_STUDY_SCHEDULE);
  const [removeSchedule] = useMutation(REMOVE_STUDY_SCHEDULE);

  const saved = data?.studySchedule?.schedule ?? null;
  const [draft, setDraft] = useState<ScheduleDraft | null>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [newStart, setNewStart] = useState(() => nextSchoolDay(today(), []));
  const [confirm, setConfirm] = useState<null | 'restart' | 'remove'>(null);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);

  // The saved plan is taken once, and again after saving; edits are kept while the data refreshes.
  useEffect(() => {
    if (!data || baseline !== null) return;
    const initial = saved ? toDraft(saved) : null;
    setDraft(initial);
    setBaseline(snapshot(initial));
  }, [data, saved, baseline]);

  const dirty = baseline !== null && snapshot(draft) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const student = data?.student?.student ?? null;
  const units = useMemo(() => student?.assignedQualificationUnits ?? [], [student]);
  const completedUnitIds = useMemo(() => new Set((data?.studentCompetences?.unitCompletions ?? []).map(u => String(u.qualificationUnitId))), [data]);
  const acknowledged = useMemo(() => new Set((data?.studentCompetences?.competences ?? []).map(c => String(c.competenceRequirementId))), [data]);
  const progress = useMemo(() => new Map<string, DraftProgress>((student?.assignedProjects ?? [])
    .filter(p => p.projectId && p.projectStatus)
    .map(p => [String(p.projectId), { status: p.projectStatus!, daysUsed: p.startDate ? schoolDaysSince(new Date(p.startDate), new Date(), holidays) : 0 }])), [student, holidays]);
  const suggested = useMemo(() => draftRows(units, progress, acknowledged, completedUnitIds), [units, progress, acknowledged, completedUnitIds]);
  const computed = useMemo(() => (draft ? computeSchedule(draft, holidays) : null), [draft, holidays]);

  if (loading && !data) return <p className="p-4">Ladataan etenemissuunnitelmaa…</p>;
  if (error) return <p className="p-4 text-destructive">Etenemissuunnitelman haku epäonnistui: {error.message}</p>;
  if (!student) return <p className="p-4">Opiskelijaa ei löytynyt.</p>;

  const pdfStudent = {
    firstName: student.firstName, lastName: student.lastName, groupId: student.groupId,
    qualificationName: student.studyingQualification?.name, titleName: student.studyingQualificationTitle?.name,
  };
  const unitChoices = units.map(u => ({ id: String(u.id), name: u.name }));
  const change = (patch: Partial<ScheduleDraft>) => setDraft(d => (d ? { ...d, ...patch } : d));

  const internshipBreaks = (start: string): ScheduleBreak[] => (data?.internships?.internships ?? [])
    .filter(i => i.startDate && i.endDate && helsinkiDay(i.endDate) >= start)
    .map(i => ({ key: `harjoittelu${i.id}`, label: `Harjoittelujakso${i.workplace?.name ? `: ${i.workplace.name}` : ''}`, start: helsinkiDay(i.startDate!), end: helsinkiDay(i.endDate!) }));

  const create = (start: string, keep?: ScheduleDraft | null) => {
    setDraft({
      title: keep?.title ?? `Suunnitelma lukuvuotta ${schoolYear(start)} varten`,
      startDate: start,
      studiesStartDate: keep?.studiesStartDate ?? null,
      rows: suggested,
      breaks: keep?.breaks ?? internshipBreaks(start),
      notes: keep?.notes ?? '',
    });
  };

  const missingProjects = draft ? suggested.filter(s => !draft.rows.some(r => r.projectId === s.projectId)) : [];

  const save = async () => {
    if (!draft) return;
    try {
      const { data: result } = await saveSchedule({ variables: { studentId, schedule: draft }, refetchQueries: ['StudyScheduleData'], awaitRefetchQueries: true });
      const response = result?.saveStudySchedule;
      if (!response?.success) {
        addAlert(response?.message ?? 'Tallennus epäonnistui.', 'error');
        return;
      }
      const next = toDraft(response.schedule);
      setDraft(next);
      setBaseline(snapshot(next));
      addAlert('Etenemissuunnitelma tallennettu.', 'success');
    } catch (e) {
      addAlert(`Tallennus epäonnistui: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };

  const remove = async () => {
    setConfirm(null);
    if (saved) {
      const { data: result } = await removeSchedule({ variables: { studentId }, refetchQueries: ['StudyScheduleData'] });
      if (!result?.removeStudySchedule?.success) {
        addAlert(result?.removeStudySchedule?.message ?? 'Poisto epäonnistui.', 'error');
        return;
      }
      addAlert('Etenemissuunnitelma poistettu.', 'success');
    }
    setDraft(null);
    setBaseline(snapshot(null));
  };

  const openCertificate = () => {
    const profile = signerData?.profile?.profile;
    setCertificate(certificateDefaults({
      firstName: student.firstName,
      lastName: student.lastName,
      qualificationName: student.studyingQualification?.name,
      studiesStartDate: draft?.studiesStartDate,
      graduation: computed?.end,
      units,
      completedUnitIds,
      unitEnds: computed ? unitEnds(computed) : new Map(),
      signer: profile ? { name: `${profile.firstName} ${profile.lastName}`, phone: profile.phone } : null,
    }));
  };

  const pdf = async () => {
    if (!draft) return;
    try {
      await downloadSchedulePdf(draft, holidays, pdfStudent, saved?.updatedAt ? helsinkiDay(saved.updatedAt) : null);
    } catch (e) {
      addAlert(`PDF:n teko epäonnistui: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };

  const withoutDuration = draft?.rows.filter(r => r.days === 0).length ?? 0;
  const missingYears = draft && computed ? schoolYearsWithoutHolidays(draft.startDate, computed.end, holidays) : [];

  return (
    <Card className="overflow-hidden pt-0">
      <CardHeader className="gap-1 border-b bg-muted py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl">Etenemissuunnitelma</CardTitle>
            <p className="text-sm text-muted-foreground">
              {saved
                ? <>Tallennettu {fiDate(helsinkiDay(saved.updatedAt))}{saved.updatedBy && <> ({saved.updatedBy.firstName} {saved.updatedBy.lastName})</>}</>
                : 'Ei tallennettua suunnitelmaa'}
              {dirty && <span className="ml-2 font-medium text-amber-800">Tallentamattomia muutoksia</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={openCertificate}><FileText className="size-4" /> Opiskelutodistus</Button>
            {draft && <Button type="button" variant="outline" onClick={pdf}><FileDown className="size-4" /> Lataa PDF</Button>}
            {draft && <Button type="button" onClick={save} disabled={!dirty || saving}><Save className="size-4" /> {saving ? 'Tallennetaan…' : 'Tallenna'}</Button>}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {!draft || !computed ? (
          <div className="space-y-3">
            <p className="text-sm">
              Suunnitelman pohja lasketaan HOKSin tutkinnon osien projekteista niiden arvioitujen kestojen mukaan, teemojen ja projektien järjestyksessä.
              Hyväksytyt ja palautetut projektit jätetään pois, ja keskeneräisille lasketaan jäljellä oleva aika. Viikonloput, arkipyhät ja ylläpidon syöttämät lomat ohitetaan.
            </p>
            <p className="text-sm text-muted-foreground">
              HOKSissa {units.length} tutkinnon osaa, pohjaan tulee {suggested.length} projektia
              {suggested.some(r => r.days === 0) && <>, joista {suggested.filter(r => r.days === 0).length} ilman kestoa</>}.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="schedule-new-start">Aloituspäivä</Label>
                <Input id="schedule-new-start" type="date" value={newStart} onChange={e => e.target.value && setNewStart(e.target.value)} className="w-44" />
              </div>
              <Button type="button" onClick={() => create(newStart)}><Calculator className="size-4" /> Laske suunnitelman pohja</Button>
              <Button type="button" variant="outline" onClick={() => setDraft({ title: `Suunnitelma lukuvuotta ${schoolYear(newStart)} varten`, startDate: newStart, studiesStartDate: null, rows: [], breaks: internshipBreaks(newStart), notes: '' })}>
                Aloita tyhjästä
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-[1fr_11rem_11rem]">
              <div className="space-y-1">
                <Label htmlFor="schedule-title">Otsikko</Label>
                <Input id="schedule-title" value={draft.title} maxLength={200} onChange={e => change({ title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="schedule-start">Aloituspäivä</Label>
                <Input id="schedule-start" type="date" value={draft.startDate} onChange={e => e.target.value && change({ startDate: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="schedule-studies-start" title="Opiskelutodistusta varten">Opinnot alkaneet</Label>
                <Input id="schedule-studies-start" type="date" value={draft.studiesStartDate ?? ''} onChange={e => change({ studiesStartDate: e.target.value || null })} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-md border bg-muted px-2.5 py-1 font-medium">
                {computed.end ? <>Arvioitu valmistuminen {fiDate(computed.end)}</> : 'Ei vielä rivejä, joilla on kesto'}
              </span>
              <span className="rounded-md border bg-muted px-2.5 py-1">Yhteensä {computed.totalDays} koulupäivää{computed.totalDays >= 5 && <> (≈ {Math.round(computed.totalDays / 5)} vk)</>}</span>
              {withoutDuration > 0 && (
                <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 font-medium text-amber-900">
                  {withoutDuration} riviltä puuttuu kesto
                </span>
              )}
            </div>

            {holidaysLoaded && missingYears.length > 0 && (
              <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                Lukuvuoden {missingYears.map(y => `${y}–${y + 1}`).join(' ja ')} lomia ei ole syötetty, joten suunnitelmassa ei ole niiden lomia.{' '}
                {isAdmin
                  ? <Link to="/holidays" className="font-medium underline">Syötä lomat</Link>
                  : 'Pyydä pääkäyttäjää syöttämään ne (Ylläpito → Lomat).'}
              </p>
            )}

            <ScheduleTable computed={computed} units={unitChoices} onChange={rows => change({ rows })} />

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => change({ rows: [...draft.rows, newRow('DEMO', draft.rows.at(-1)?.unitId ?? null)] })}>
                <Plus className="size-4" /> Lisää näyttö
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => change({ rows: [...draft.rows, newRow('OTHER')] })}>
                <Plus className="size-4" /> Lisää muu rivi
              </Button>
              {missingProjects.length > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={() => change({ rows: [...draft.rows, ...missingProjects] })} title={missingProjects.map(p => p.label).join(', ')}>
                  <Plus className="size-4" /> Lisää puuttuvat projektit ({missingProjects.length})
                </Button>
              )}
            </div>

            <BreaksEditor
              breaks={draft.breaks} onChange={breaks => change({ breaks })} startDate={draft.startDate} end={computed.end}
              holidaysWithin={computed.items.filter(i => i.type === 'break' && !i.personal).length}
            />

            <div className="space-y-1">
              <Label htmlFor="schedule-notes">Lisätiedot</Label>
              <Textarea id="schedule-notes" rows={3} maxLength={5000} value={draft.notes} onChange={e => change({ notes: e.target.value })} placeholder="Esim. mitä on sovittu, tukitoimet tai seuraava tarkistus" />
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t pt-3">
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirm('restart')}><Calculator className="size-4" /> Laske pohja uudelleen</Button>
              <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirm('remove')}>
                {saved ? 'Poista suunnitelma' : 'Hylkää suunnitelma'}
              </Button>
            </div>
          </>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirm === 'restart'}
        title="Lasketaanko pohja uudelleen?"
        description="Rivit lasketaan uudelleen HOKSin projekteista. Omat rivit (esim. näytöt), muutetut kestot ja huomiot poistuvat; otsikko, päivät, lomat ja lisätiedot säilyvät. Muutos tallentuu vasta, kun tallennat."
        confirmText="Laske uudelleen"
        onConfirm={() => { setConfirm(null); if (draft) create(draft.startDate, draft); }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'remove'}
        title={saved ? 'Poistetaanko etenemissuunnitelma?' : 'Hylätäänkö suunnitelma?'}
        description={saved ? 'Tallennettu suunnitelma poistetaan pysyvästi.' : 'Tallentamaton suunnitelma hylätään.'}
        confirmText={saved ? 'Poista' : 'Hylkää'}
        onConfirm={remove}
        onCancel={() => setConfirm(null)}
      />
      <CertificateDialog studentId={studentId} initial={certificate} onClose={() => setCertificate(null)} />
    </Card>
  );
};

export default StudyScheduleTab;
