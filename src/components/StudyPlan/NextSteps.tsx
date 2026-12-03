// The study plan's Seuraavaksi card (issue #67): what the student does next and, for a
// teacher, what is still to be agreed in the HOKS. The choice is made in next-steps.ts.

import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { internalLink } from '@/lib/internal-links';
import type { NextProject, NextSteps as Steps } from './next-steps';

const STATUS: Record<string, { label: string; className: string }> = {
  REJECTED: { label: 'Korjattavana', className: 'bg-red-100 text-red-900' },
  WORKING: { label: 'Työn alla', className: 'bg-amber-100 text-amber-900' },
};

function ProjectItem({ project }: { project: NextProject }) {
  const status = project.status ? STATUS[project.status] : undefined;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded border bg-background p-2 text-sm">
      <span className="min-w-0">
        <Link to={internalLink('project', project.id)} className="font-medium underline-offset-4 hover:underline">{project.name}</Link>
        <span className="block text-xs text-muted-foreground">
          {project.unitName} · {project.partName}
          {project.competencesLeft !== null && ` · kerryttää ${project.competencesLeft} ${project.competencesLeft === 1 ? 'osaamisen' : 'osaamista'}`}
        </span>
      </span>
      {status && <Badge className={status.className}>{status.label}</Badge>}
    </li>
  );
}

const NextSteps = ({ steps, teacher }: { steps: Steps; teacher: boolean }) => {
  const { inProgress, next, gaps } = steps;
  const nothing = inProgress.length === 0 && next.length === 0;
  const withoutProject = gaps.reduce((sum, gap) => sum + gap.withoutProject, 0);

  return (
    <section aria-labelledby="next-steps" className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <h2 id="next-steps" className="flex items-center gap-2 text-lg font-semibold">
        <ArrowRight className="size-5" /> Seuraavaksi
      </h2>

      {inProgress.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium">Kesken</p>
          <ul className="space-y-1">{inProgress.map(p => <ProjectItem key={p.id} project={p} />)}</ul>
        </div>
      )}
      {next.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium">{inProgress.length > 0 ? 'Sen jälkeen' : 'Aloita seuraavaksi'}</p>
          <ul className="space-y-1">{next.map(p => <ProjectItem key={p.id} project={p} />)}</ul>
        </div>
      )}
      {nothing && (
        <p className="text-sm text-muted-foreground">
          {teacher ? 'Opiskelijalla ei ole keskeneräisiä eikä aloittamattomia projekteja.' : 'Sinulla ei ole keskeneräisiä eikä aloittamattomia projekteja.'}
        </p>
      )}

      {teacher && withoutProject > 0 && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4 shrink-0" />
            {withoutProject} {withoutProject === 1 ? 'osaaminen' : 'osaamista'} ilman projektia: sovi HOKSissa tunnistettaviksi tai työpaikalla hankittaviksi
          </p>
          <ul className="ml-6 list-disc">
            {gaps.map(gap => <li key={gap.unitId}>{gap.unitName}: {gap.withoutProject}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
};

export default NextSteps;
