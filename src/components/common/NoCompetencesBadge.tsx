// A project without osaamiset, shown to teachers (issue #66): accepting it gives the student
// no osaamiset, and the study plan cannot tell what it gives. Not shown to students.

import { AlertTriangle, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const WHY = 'Projektiin ei ole liitetty osaamisia, joten sen hyväksyminen ei kerrytä opiskelijan osaamisia eikä opintosuunnitelma näytä, mitä osaamisia projekti kerryttää.';

/** A small mark for lists. */
export default function NoCompetencesBadge() {
  return (
    <Badge className="gap-1 bg-amber-100 text-amber-900" title={`${WHY} Liitä osaamiset projektin muokkauksessa.`}>
      <AlertTriangle className="size-3" /> Ei osaamisia
    </Badge>
  );
}

/** A notice for the project's own page and its editing; onEdit opens the editing. */
export function MissingCompetencesNotice({ onEdit }: { onEdit?: () => void }) {
  return (
    <div role="status" className="flex w-full flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <AlertTriangle className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <strong>Ei osaamisia.</strong> {WHY}
      </span>
      {onEdit && (
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil className="size-4" /> Liitä osaamiset
        </Button>
      )}
    </div>
  );
}
