// A group work's team size (#79) in creating and editing a project.
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function GroupSizeFields({ min, max, onChange }: { min: number; max: number; onChange: (size: { groupMin: number; groupMax: number }) => void }) {
  return (
    <div className="space-y-1">
      <Label>Ryhmän koko</Label>
      <div className="flex items-center gap-2 text-sm">
        <Input type="number" min={1} max={10} value={min} aria-label="Ryhmän vähimmäiskoko" className="w-20"
          onChange={e => onChange({ groupMin: Number(e.target.value), groupMax: max })} />
        <span>–</span>
        <Input type="number" min={1} max={10} value={max} aria-label="Ryhmän enimmäiskoko" className="w-20"
          onChange={e => onChange({ groupMin: min, groupMax: Number(e.target.value) })} />
        <span className="text-muted-foreground">henkeä</span>
      </div>
      <p className="text-xs text-muted-foreground">Ryhmätyö alkaa, kun ryhmässä on vähimmäismäärä jäseniä. Ryhmään voi liittyä enimmäismäärään asti.</p>
    </div>
  );
}
