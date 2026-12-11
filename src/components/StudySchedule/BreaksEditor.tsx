// The student's own breaks in an etenemissuunnitelma, e.g. internships or a longer absence: no
// work is planned on them. The school's holidays come from Ylläpito > Lomat and are not edited
// here. Folded by default; the table shows both where they come.

import { useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { addDays, fiDate, newKey, type ScheduleBreak } from '@/lib/study-schedule';

const BreaksEditor = ({ breaks, onChange, startDate, end, holidaysWithin }: {
  breaks: ScheduleBreak[];
  onChange: (breaks: ScheduleBreak[]) => void;
  startDate: string;
  /** The plan's last school day: later breaks are shown dimmed. */
  end: string | null;
  /** The school's holidays within the plan. */
  holidaysWithin: number;
}) => {
  const [open, setOpen] = useState(false);
  const update = (key: string, change: Partial<ScheduleBreak>) => onChange(breaks.map(b => (b.key === key ? { ...b, ...change } : b)));
  const sorted = [...breaks].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <section className="rounded-lg border">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold">
        <ChevronRight className={cn('size-4 transition-transform', open && 'rotate-90')} aria-hidden />
        Omat tauot
        <span className="font-normal text-muted-foreground">
          {breaks.length === 0 ? 'ei taukoja' : `${breaks.length} kpl`} · koulun lomia suunnitelman aikana {holidaysWithin}
        </span>
      </button>
      {open && (
        <div className="space-y-2 border-t px-3 py-3">
          <p className="text-xs text-muted-foreground">
            Lisää tähän opiskelijan omat tauot, esim. harjoittelujaksot tai pidempi poissaolo: niille ei suunnitella työtä.
            Koulun lomat tulevat ylläpidon asetuksista (Ylläpito → Lomat), ja viikonloput ja arkipyhät ohitetaan aina.
          </p>
          {sorted.length > 0 && (
            <ul className="space-y-1.5">
              {sorted.map(b => {
                const after = end !== null && b.start > end;
                const before = b.end < startDate;
                return (
                  <li key={b.key} className={cn('flex flex-wrap items-center gap-2', (after || before) && 'opacity-60')}>
                    <Input aria-label="Tauon nimi" value={b.label} maxLength={100} onChange={e => update(b.key, { label: e.target.value })} className="h-8 w-64" />
                    <Input type="date" aria-label={`${b.label}: alkaa`} value={b.start} onChange={e => e.target.value && update(b.key, { start: e.target.value, end: b.end < e.target.value ? e.target.value : b.end })} className="h-8 w-40" />
                    <span aria-hidden>–</span>
                    <Input type="date" aria-label={`${b.label}: päättyy`} value={b.end} min={b.start} onChange={e => e.target.value && update(b.key, { end: e.target.value < b.start ? b.start : e.target.value })} className="h-8 w-40" />
                    <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive" aria-label={`Poista tauko: ${b.label} ${fiDate(b.start)}`} onClick={() => onChange(breaks.filter(x => x.key !== b.key))}>
                      <Trash2 className="size-4" />
                    </Button>
                    {after && <span className="text-xs text-muted-foreground">suunnitelman jälkeen</span>}
                    {before && <span className="text-xs text-muted-foreground">ennen aloitusta</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange([...breaks, { key: newKey('b'), label: 'Tauko', start: startDate, end: addDays(startDate, 4) }])}>
            <Plus className="size-4" /> Lisää tauko
          </Button>
        </div>
      )}
    </section>
  );
};

export default BreaksEditor;
