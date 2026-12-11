// The content editor's right side when no theme is chosen: the qualification's gaps in
// numbers, or the chosen unit's osaamiset with the projects that give them.
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { qualificationGaps, unitGaps, type TreePart, type TreeProject, type TreeUnit } from '@/lib/curriculum-gaps';

export function QualificationOverview({ name, totals }: { name: string; totals: ReturnType<typeof qualificationGaps> }) {
  const gaps = [
    { count: totals.unitsWithoutParts, text: 'tutkinnon osaa ilman teemoja' },
    { count: totals.partsWithoutProjects, text: 'teemaa ilman projekteja' },
    { count: totals.projectsWithoutCompetences, text: 'projektia ilman osaamisia' },
    { count: totals.uncoveredCompetences, text: 'osaamista, joita mikään aktiivinen projekti ei kerrytä' },
    { count: totals.unitsWithoutDemo, text: 'tutkinnon osaa ilman näyttöä' },
    { count: totals.unitsWithManyDemos, text: 'tutkinnon osaa, joissa on useampi kuin yksi näyttö' },
  ];
  const none = gaps.every(gap => gap.count === 0);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{name}</h2>
        <p className="text-sm text-muted-foreground">
          {totals.units} tutkinnon osaa käytössä, {totals.parts} teemaa, {totals.projects} projektia.
        </p>
      </div>
      {none ? (
        <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 className="size-4" /> Ei puutteita: jokaisella tutkinnon osalla on teemat, projektit ja yksi näyttö, ja kaikki osaamiset kertyvät projekteista.
        </p>
      ) : (
        <ul className="space-y-1.5 text-sm" aria-label="Puutteet">
          {gaps.filter(gap => gap.count > 0).map(gap => (
            <li key={gap.text} className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" aria-hidden />
              <span><strong>{gap.count}</strong> {gap.text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">Valitse vasemmalta tutkinnon osa, sitten teema ja projekti. Valittua teemaa tai projektia voi muokata, esikatsella ja tallentaa tässä.</p>
    </div>
  );
}

export function UnitOverview({ unit, onOpenProject }: { unit: TreeUnit; onOpenProject: (project: TreeProject, part: TreePart) => void }) {
  const gaps = unitGaps(unit);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{unit.name}</h2>
        <p className="text-sm text-muted-foreground">
          {[unit.scope ? `${unit.scope} osp` : null, unit.isMandatory ? 'pakollinen' : unit.isMandatory === false ? 'valinnainen' : null, `${unit.parts.length} teemaa`]
            .filter(Boolean).join(' · ')}
        </p>
        {!gaps.inUse && <p className="mt-1 text-sm text-muted-foreground">Tutkinnon osa ei ole käytössä, joten sen puutteita ei näytetä.</p>}
      </div>

      {gaps.noDemo && (
        <p className="flex items-center gap-2 text-sm"><AlertTriangle className="size-4 text-amber-600" aria-hidden /> Tutkinnon osalla ei ole näyttöä. Lisää johonkin teemaan projekti, jonka tyyppi on Näyttö.</p>
      )}
      {gaps.manyDemos && (
        <p className="flex items-center gap-2 text-sm">
          <AlertTriangle className="size-4 text-amber-600" aria-hidden /> Tutkinnon osalla on {gaps.demos.length} näyttöä: {gaps.demos.map(d => d.name).join(', ')}. Tutkinnon osalla pitäisi olla yksi näyttö.
        </p>
      )}
      {gaps.inUse && gaps.demos.length === 1 && (
        <p className="text-sm text-muted-foreground">Näyttö: <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => {
          const demo = gaps.demos[0];
          const part = unit.parts.find(p => p.projects.some(pr => pr.id === demo.id));
          if (part) onOpenProject(demo, part);
        }}>{gaps.demos[0].name}</button></p>
      )}

      {gaps.requirements.length === 0 ? (
        <p className="text-sm text-muted-foreground">Tutkinnon osalle ei ole ammattitaitovaatimuksia.</p>
      ) : (
        <>
          <p className="text-sm">
            Osaamiset: <strong>{gaps.requirements.length - gaps.uncovered.length}/{gaps.requirements.length}</strong> kertyy aktiivisista projekteista.
            {gaps.uncovered.length > 0 && <> Valitse teema ja lisää projekti tai liitä osaamiset projektiin.</>}
          </p>
          {unit.competenceRequirementGroups.map(group => (
            <div key={group.id} className="space-y-1.5">
              {group.title && <h3 className="text-sm font-semibold">{group.title}</h3>}
              <ul className="space-y-1" aria-label={group.title ?? 'Osaamiset'}>
                {group.requirements.map(requirement => {
                  const coverage = gaps.coveredBy.get(String(requirement.id)) ?? [];
                  const missing = gaps.inUse && coverage.length === 0;
                  return (
                    <li key={requirement.id} className={cn('rounded-md border px-3 py-2 text-sm', missing && 'border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100')}>
                      <div className="flex items-start gap-2">
                        {missing
                          ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="Ei projektia" />
                          : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-hidden />}
                        <span className="min-w-0 flex-1">{requirement.description}</span>
                      </div>
                      {coverage.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 pl-6 text-xs">
                          {coverage.map(({ project, part }) => (
                            <button
                              key={project.id}
                              type="button"
                              onClick={() => onOpenProject(project, part)}
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {project.name}
                            </button>
                          ))}
                        </div>
                      ) : missing && <p className="mt-1 pl-6 text-xs">Mikään aktiivinen projekti ei kerrytä tätä osaamista.</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
