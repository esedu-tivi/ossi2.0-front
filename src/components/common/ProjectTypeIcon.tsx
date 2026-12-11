// The icon of a project's type (issue #77); a normal project has none unless asked.
import { FileText, ListChecks, ClipboardCheck, PlugZap, Presentation, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PROJECT_TYPE_LABEL } from '@/lib/project-types';
import type { ProjectType } from '@/types';

const ICONS: Record<ProjectType, typeof FileText> = { NORMAL: FileText, QUICK_TEST: ListChecks, GROUP: Users, TEST: ClipboardCheck, EXTERNAL: PlugZap, DEMO: Presentation };

export default function ProjectTypeIcon({ type, className, showNormal = false }: { type?: ProjectType | null; className?: string; showNormal?: boolean }) {
  if (!type || (type === 'NORMAL' && !showNormal)) return null;
  const Icon = ICONS[type];
  return <Icon className={cn('size-4 shrink-0 text-muted-foreground', className)} aria-label={PROJECT_TYPE_LABEL[type]} role="img"><title>{PROJECT_TYPE_LABEL[type]}</title></Icon>;
}
