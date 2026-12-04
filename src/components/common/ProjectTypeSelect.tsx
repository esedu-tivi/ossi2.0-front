// Choosing a project's type in creating and editing a project (issue #77).
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ProjectTypeIcon from '@/components/common/ProjectTypeIcon';
import { AVAILABLE_PROJECT_TYPES, PROJECT_TYPE_DESCRIPTION, PROJECT_TYPE_LABEL } from '@/lib/project-types';
import type { ProjectType } from '@/types';

export default function ProjectTypeSelect({ value, onChange }: { value: ProjectType; onChange: (type: ProjectType) => void }) {
  // A type not yet available stays shown when a project already has it.
  const types = AVAILABLE_PROJECT_TYPES.includes(value) ? AVAILABLE_PROJECT_TYPES : [...AVAILABLE_PROJECT_TYPES, value];
  return (
    <div className="space-y-1">
      <Label htmlFor="project-type">Projektin tyyppi</Label>
      <Select value={value} onValueChange={next => onChange(next as ProjectType)}>
        <SelectTrigger id="project-type" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {types.map(type => (
            <SelectItem key={type} value={type}>
              <ProjectTypeIcon type={type} showNormal /> {PROJECT_TYPE_LABEL[type]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{PROJECT_TYPE_DESCRIPTION[value]}</p>
    </div>
  );
}
