// Ylläpito > Lomat: the school's holidays and other days without teaching, by school year. No work
// is planned on them in the students' etenemissuunnitelmat; a change moves every plan's dates.

import { useMemo, useState } from 'react';
import { useMutation } from '@apollo/client';
import { CalendarOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAlerts } from '@/context/use-alerts';
import { ADD_SCHOOL_HOLIDAYS, REMOVE_SCHOOL_HOLIDAY, UPDATE_SCHOOL_HOLIDAY } from '@/graphql/SchoolHolidays';
import { useSchoolHolidays, type SchoolHoliday } from '@/hooks/useSchoolHolidays';
import { daysBetween, fiDate, isSchoolDay, addDays, schoolYearOf, suggestedHolidays, today } from '@/lib/study-schedule';

interface Draft { label: string; start: string; end: string }

type Response = { success: boolean; message?: string | null };

/** Weekdays in the holiday that are not public holidays: the school days it takes away. */
function weekdays(start: string, end: string) {
  let count = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (isSchoolDay(d, [])) count++;
  return count;
}

function HolidayFields({ value, onChange, idPrefix }: { value: Draft; onChange: (value: Draft) => void; idPrefix: string }) {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-label`}>Nimi</Label>
        <Input id={`${idPrefix}-label`} value={value.label} maxLength={100} placeholder="Esim. Joululoma tai Koulutuspäivä" onChange={e => onChange({ ...value, label: e.target.value })} className="w-64" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-start`}>Alkaa</Label>
        <Input id={`${idPrefix}-start`} type="date" value={value.start} onChange={e => onChange({ ...value, start: e.target.value, end: value.end && value.end < e.target.value ? e.target.value : value.end })} className="w-40" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-end`}>Päättyy</Label>
        <Input id={`${idPrefix}-end`} type="date" min={value.start} value={value.end} onChange={e => onChange({ ...value, end: e.target.value })} className="w-40" />
      </div>
    </>
  );
}

const valid = (d: Draft) => d.label.trim() !== '' && d.start !== '' && d.end !== '' && d.end >= d.start;

const SchoolHolidaysPage = () => {
  const { addAlert } = useAlerts();
  const { list, loading, error } = useSchoolHolidays();
  const refetch = { refetchQueries: ['SchoolHolidays'], awaitRefetchQueries: true };
  const [addHolidays, { loading: adding }] = useMutation<{ addSchoolHolidays: Response }>(ADD_SCHOOL_HOLIDAYS, refetch);
  const [updateHoliday] = useMutation<{ updateSchoolHoliday: Response }>(UPDATE_SCHOOL_HOLIDAY, refetch);
  const [removeHoliday] = useMutation<{ removeSchoolHoliday: Response }>(REMOVE_SCHOOL_HOLIDAY, refetch);

  const currentYear = schoolYearOf(today());
  const [draft, setDraft] = useState<Draft>({ label: '', start: '', end: '' });
  const [editing, setEditing] = useState<{ id: string; value: Draft } | null>(null);
  const [removing, setRemoving] = useState<SchoolHoliday | null>(null);
  const [suggestYear, setSuggestYear] = useState(currentYear);

  const byYear = useMemo(() => {
    const groups = new Map<number, SchoolHoliday[]>();
    for (const h of [...list].sort((a, b) => a.start.localeCompare(b.start))) groups.set(schoolYearOf(h.start), [...(groups.get(schoolYearOf(h.start)) ?? []), h]);
    return [...groups.entries()].sort(([a], [b]) => b - a);
  }, [list]);
  const years = new Set(byYear.map(([year]) => year));
  const missing = [currentYear, currentYear + 1].filter(y => !years.has(y));

  const result = (response: Response | undefined, done: string) => {
    if (response?.success) {
      addAlert(done, 'success');
      return true;
    }
    addAlert(response?.message ?? 'Tallennus epäonnistui.', 'error');
    return false;
  };

  const add = async () => {
    const { data } = await addHolidays({ variables: { holidays: [{ label: draft.label.trim(), start: draft.start, end: draft.end }] } });
    if (result(data?.addSchoolHolidays, 'Loma lisätty.')) setDraft({ label: '', start: '', end: '' });
  };

  const addSuggestions = async () => {
    const existing = new Set(list.filter(h => schoolYearOf(h.start) === suggestYear).map(h => h.label.toLowerCase()));
    const holidays = suggestedHolidays(suggestYear).filter(h => !existing.has(h.label.toLowerCase()));
    if (holidays.length === 0) {
      addAlert(`Lukuvuodella ${suggestYear}–${suggestYear + 1} on jo syys-, joulu-, talvi- ja kesäloma.`, 'info');
      return;
    }
    const { data } = await addHolidays({ variables: { holidays } });
    result(data?.addSchoolHolidays, `Lisätty ${holidays.length} ehdotusta lukuvuodelle ${suggestYear}–${suggestYear + 1}. Tarkista päivät.`);
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { data } = await updateHoliday({ variables: { id: editing.id, holiday: { ...editing.value, label: editing.value.label.trim() } } });
    if (result(data?.updateSchoolHoliday, 'Loma tallennettu.')) setEditing(null);
  };

  const remove = async () => {
    if (!removing) return;
    const holiday = removing;
    setRemoving(null);
    const { data } = await removeHoliday({ variables: { id: holiday.id } });
    result(data?.removeSchoolHoliday, `${holiday.label} poistettu.`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><CalendarOff className="size-6" aria-hidden /> Lomat</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Koulun lomat ja muut opetuksettomat päivät. Opiskelijoiden etenemissuunnitelmissa niille ei suunnitella työtä,
          ja muutos siirtää kaikkien suunnitelmien päivät heti. Viikonloput ja arkipyhät (esim. loppiainen, pääsiäinen, vappu, helatorstai)
          ohitetaan aina, joten niitä ei tarvitse lisätä.
        </p>
      </div>

      {missing.length > 0 && !loading && (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Lukuvuoden {missing.map(y => `${y}–${y + 1}`).join(' ja ')} lomia ei ole vielä syötetty.
        </p>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">Lisää loma</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <HolidayFields value={draft} onChange={setDraft} idPrefix="new-holiday" />
            <Button type="button" onClick={add} disabled={!valid(draft) || adding}><Plus className="size-4" /> Lisää</Button>
          </div>
          <div className="flex flex-wrap items-end gap-3 border-t pt-4">
            <div className="space-y-1">
              <Label htmlFor="suggest-year">Ehdotukset lukuvuodelle</Label>
              <select id="suggest-year" value={suggestYear} onChange={e => setSuggestYear(Number(e.target.value))} className="h-9 rounded-md border bg-background px-2 text-sm">
                {[currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map(y => <option key={y} value={y}>{y}–{y + 1}</option>)}
              </select>
            </div>
            <Button type="button" variant="outline" onClick={addSuggestions} disabled={adding}>Lisää ehdotukset</Button>
            <p className="max-w-xl text-xs text-muted-foreground">
              Lisää puuttuvat syys-, joulu-, talvi- ja kesälomat tavallisilla viikoilla (syysloma vk 42, talviloma vk 9, kesäloma vk 23–32).
              Korjaa päivät lukuvuoden aikataulun mukaan.
            </p>
          </div>
        </CardContent>
      </Card>

      {loading && list.length === 0 && <p>Ladataan lomia…</p>}
      {error && <p className="text-destructive">Lomien haku epäonnistui: {error.message}</p>}

      {byYear.map(([year, holidays]) => (
        <section key={year} aria-labelledby={`year-${year}`} className="rounded-lg border">
          <h2 id={`year-${year}`} className="border-b bg-muted px-3 py-2 font-semibold">Lukuvuosi {year}–{year + 1}</h2>
          <ul className="divide-y">
            {holidays.map(h => (
              <li key={h.id} className="px-3 py-2">
                {editing?.id === h.id ? (
                  <div className="flex flex-wrap items-end gap-3">
                    <HolidayFields value={editing.value} onChange={value => setEditing({ id: h.id, value })} idPrefix={`edit-${h.id}`} />
                    <Button type="button" onClick={saveEdit} disabled={!valid(editing.value)}>Tallenna</Button>
                    <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Peruuta</Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="w-56 font-medium">{h.label}</span>
                    <span className="w-56 tabular-nums">{fiDate(h.start)}{h.end !== h.start && <> – {fiDate(h.end)}</>}</span>
                    <span className="text-sm text-muted-foreground">
                      {daysBetween(h.start, h.end) + 1} pv, joista koulupäiviä {weekdays(h.start, h.end)}
                    </span>
                    <span className="ml-auto flex gap-1">
                      <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Muokkaa: ${h.label} ${fiDate(h.start)}`} onClick={() => setEditing({ id: h.id, value: { label: h.label, start: h.start, end: h.end } })}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" aria-label={`Poista: ${h.label} ${fiDate(h.start)}`} onClick={() => setRemoving(h)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ConfirmDialog
        open={removing !== null}
        title={`Poistetaanko ${removing?.label ?? 'loma'}?`}
        description={removing ? `${fiDate(removing.start)} – ${fiDate(removing.end)}. Opiskelijoiden etenemissuunnitelmien päivät lasketaan uudelleen ilman tätä lomaa.` : undefined}
        confirmText="Poista"
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
};

export default SchoolHolidaysPage;
