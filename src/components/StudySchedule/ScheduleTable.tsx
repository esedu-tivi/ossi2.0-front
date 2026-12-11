// The etenemissuunnitelma as a table, as in the teachers' former Excel: teema, projekti, kesto,
// deadline and huomio, with the holidays where they come. Given onChange, the rows are edited.

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  daysBetween, fiDate, fiShortDate, newRow, type ComputedSchedule, type RowKind, type ScheduleRow,
} from '@/lib/study-schedule';

export interface UnitChoice { id: string; name: string }

const SELECT = 'h-8 rounded-md border bg-background px-1.5 text-sm';

const kindLabel: Record<RowKind, string> = { PROJECT: 'Projekti', DEMO: 'Näyttö', OTHER: 'Muu' };

function weeks(days: number) {
  if (days < 5) return null;
  const w = days / 5;
  return `≈ ${Number.isInteger(w) ? w : w.toFixed(1).replace('.', ',')} vk`;
}

const ScheduleTable = ({ computed, units = [], onChange }: {
  computed: ComputedSchedule;
  units?: UnitChoice[];
  onChange?: (rows: ScheduleRow[]) => void;
}) => {
  const rows = computed.rows.map(r => r.row);
  const editable = Boolean(onChange);
  const update = (index: number, change: Partial<ScheduleRow>) => onChange?.(rows.map((r, i) => (i === index ? { ...r, ...change } : r)));
  const move = (index: number, to: number) => {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    onChange?.(next);
  };
  const insertBelow = (index: number) => {
    const at = rows[index];
    onChange?.([...rows.slice(0, index + 1), newRow('OTHER', at?.unitId ?? null, at?.theme ?? ''), ...rows.slice(index + 1)]);
  };
  const unitName = new Map(units.map(u => [u.id, u.name]));

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[56rem] text-sm">
        <thead className="bg-muted text-left">
          <tr>
            <th className="w-20 px-2 py-2 font-semibold">Teema</th>
            <th className="px-2 py-2 font-semibold">Projekti</th>
            {editable && <th className="w-44 px-2 py-2 font-semibold">Tutkinnon osa</th>}
            <th className="w-24 px-2 py-2 text-right font-semibold" title="Koulupäivää (ma–pe, ei arkipyhiä eikä lomia)">Kesto (pv)</th>
            {editable && <th className="w-24 px-2 py-2 text-right font-semibold">Alkaa</th>}
            <th className="w-24 px-2 py-2 text-right font-semibold">Deadline</th>
            <th className="px-2 py-2 font-semibold">Huomio</th>
            {editable && <th className="w-32 px-2 py-2"><span className="sr-only">Toiminnot</span></th>}
          </tr>
        </thead>
        <tbody>
          {computed.items.map(item => {
            if (item.type === 'break') {
              const { key, label, start, end } = item.item;
              return (
                <tr key={`break-${key}`} className="border-t bg-sky-50 font-semibold text-sky-950">
                  <td className="px-2 py-1.5" />
                  <td className="px-2 py-1.5">{label} {fiShortDate(start)}–{fiDate(end)}</td>
                  {editable && <td />}
                  <td className="px-2 py-1.5 text-right font-normal text-muted-foreground" title="Kalenteripäivää">{daysBetween(start, end) + 1} vrk</td>
                  {editable && <td className="px-2 py-1.5 text-right font-normal">{fiDate(start)}</td>}
                  <td className="px-2 py-1.5 text-right">{fiDate(end)}</td>
                  <td colSpan={editable ? 2 : 1} />
                </tr>
              );
            }
            const { index, scheduled: { row, start, end } } = item;
            // A missing duration is the teacher's to fill in; the student sees no warning.
            const missing = editable && row.days === 0;
            const bold = row.kind === 'DEMO';
            const name = row.label || kindLabel[row.kind];
            return (
              <tr key={row.key} className={cn('border-t align-middle', missing && 'bg-amber-50')}>
                <td className="px-2 py-1">
                  {editable
                    ? <Input aria-label={`Teema: ${name}`} value={row.theme} maxLength={40} onChange={e => update(index, { theme: e.target.value })} className={cn('h-8 px-1.5', bold && 'font-semibold')} />
                    : <span className={cn(bold && 'font-semibold')}>{row.theme}</span>}
                </td>
                <td className="px-2 py-1">
                  {editable ? (
                    <div className="flex items-center gap-1.5">
                      {row.kind !== 'PROJECT' && !row.projectId && (
                        <select aria-label={`Rivin tyyppi: ${name}`} className={SELECT} value={row.kind} onChange={e => update(index, { kind: e.target.value as RowKind })}>
                          <option value="DEMO">Näyttö</option>
                          <option value="OTHER">Muu</option>
                        </select>
                      )}
                      <Input aria-label={`Nimi: ${name}`} value={row.label} maxLength={200} placeholder={row.kind === 'DEMO' ? 'Näyttö' : 'Esim. työelämäjakso'} onChange={e => update(index, { label: e.target.value })} className={cn('h-8 px-1.5', bold && 'font-semibold')} />
                    </div>
                  ) : <span className={cn(bold && 'font-semibold')}>{name}</span>}
                </td>
                {editable && (
                  <td className="px-2 py-1">
                    <select aria-label={`Tutkinnon osa: ${name}`} className={cn(SELECT, 'w-full max-w-44')} value={row.unitId ?? ''} onChange={e => update(index, { unitId: e.target.value || null })} title={row.unitId ? unitName.get(row.unitId) : undefined}>
                      <option value="">–</option>
                      {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                      {row.unitId && !unitName.has(row.unitId) && <option value={row.unitId}>(poistettu osa)</option>}
                    </select>
                  </td>
                )}
                <td className="px-2 py-1 text-right">
                  {editable ? (
                    <Input
                      type="number" min={0} max={365} inputMode="numeric" aria-label={`Kesto koulupäivinä: ${name}`}
                      value={String(row.days)} onChange={e => update(index, { days: Math.min(365, Math.max(0, Math.floor(Number(e.target.value) || 0))) })}
                      title={weeks(row.days) ?? undefined}
                      className={cn('ml-auto h-8 w-20 px-1.5 text-right tabular-nums', missing && 'border-amber-500', bold && 'font-semibold')}
                    />
                  ) : <span className={cn('tabular-nums', bold && 'font-semibold')}>{row.days > 0 ? row.days : '–'}</span>}
                </td>
                {editable && <td className="px-2 py-1 text-right tabular-nums text-muted-foreground">{start ? fiDate(start) : ''}</td>}
                <td className={cn('px-2 py-1 text-right tabular-nums', bold && 'font-semibold')}>
                  {end ? fiDate(end) : missing ? <span className="text-xs font-medium text-amber-800">kesto puuttuu</span> : ''}
                </td>
                <td className="px-2 py-1">
                  {editable
                    ? <Input aria-label={`Huomio: ${name}`} value={row.note} maxLength={500} onChange={e => update(index, { note: e.target.value })} className="h-8 px-1.5" />
                    : row.note}
                </td>
                {editable && (
                  <td className="px-1 py-1">
                    <div className="flex justify-end">
                      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Siirrä ylös: ${name}`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp className="size-4" /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Siirrä alas: ${name}`} disabled={index === rows.length - 1} onClick={() => move(index, index + 1)}><ArrowDown className="size-4" /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Lisää rivi alle: ${name}`} title="Lisää rivi tämän alle" onClick={() => insertBelow(index)}><Plus className="size-4" /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive" aria-label={`Poista: ${name}`} onClick={() => onChange?.(rows.filter((_, i) => i !== index))}><Trash2 className="size-4" /></Button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {computed.items.length === 0 && (
            <tr><td colSpan={editable ? 8 : 5} className="px-2 py-6 text-center text-muted-foreground">Suunnitelmassa ei ole vielä rivejä.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default ScheduleTable;
