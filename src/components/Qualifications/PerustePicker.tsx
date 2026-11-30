// Checkboxes for choosing the OSSI perusteet (versions of one qualification) that a
// unit is offered in.

import { Checkbox } from '@/components/ui/checkbox';
import { qualificationStatus, STATUS_LABEL, type PerusteOption } from './qualification-status';

const PerustePicker = ({ options, selected, onChange, legend = 'Tarjotaan perusteissa' }: {
  options: PerusteOption[];
  selected: Set<number>;
  onChange: (selected: Set<number>) => void;
  legend?: string;
}) => (
  <fieldset className="space-y-2">
    <legend className="text-sm font-medium">{legend}</legend>
    {options.map(p => (
      <label key={p.id} className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={selected.has(p.id)}
          onCheckedChange={checked => {
            const next = new Set(selected);
            if (checked === true) next.add(p.id); else next.delete(p.id);
            onChange(next);
          }}
        />
        Peruste {p.diaarinumero ?? p.id}
        <span className="text-muted-foreground">({STATUS_LABEL[qualificationStatus(p)].toLowerCase()})</span>
      </label>
    ))}
  </fieldset>
);

export default PerustePicker;
