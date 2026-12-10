// The bundles at the top of the "Valmiit" column (see lib/done-bundles.ts): a done unit opens to
// its themes and a theme to its accepted projects, as in the "Projektit" column. One unit and
// one theme are open at a time, remembered in the browser tab.
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRememberedState } from '@/hooks/useRememberedState';
import type { DoneBundles as Bundles, DoneTheme } from '@/lib/done-bundles';
import StudentProjectListItem from './StudentProjectListItem';
import ProjectCardDetails from './ProjectCardDetails';
import { AcceptedIcon } from './board-status';
import { UnitProgressBar } from './UnitProgressBar';

const projectCount = (n: number) => `${n} ${n === 1 ? 'projekti' : 'projektia'}`;

interface Props {
  bundles: Bundles;
  openProject: (projectId: number) => void;
  /** Whose board it is, when a teacher looks at it: keeps its open bundles apart. */
  studentId?: string | number;
}

function ThemeProjects({ theme, openProject }: { theme: DoneTheme; openProject: (projectId: number) => void }) {
  return (
    <div className="flex flex-col gap-2 pb-2 pl-2">
      {theme.projects.map(project => (
        <StudentProjectListItem
          key={project.parentProject.id}
          project={project.parentProject}
          openEditProject={() => openProject(project.parentProject.id)}
          icon={<AcceptedIcon />}
          details={<ProjectCardDetails project={project} />}
        />
      ))}
    </div>
  );
}

/** A theme that opens to its projects. */
function ThemeToggle({ theme, open, onToggle, context }: { theme: DoneTheme; open: boolean; onToggle: () => void; context?: string }) {
  return (
    <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 rounded-md py-2 pl-2 pr-2 text-left text-sm hover:bg-accent">
      <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200', !open && '-rotate-90')} />
      <span className="min-w-0 flex-1">
        {context && <span className="block truncate text-xs text-muted-foreground">{context}</span>}
        <span className="block font-medium">{theme.part.name}</span>
      </span>
      <span className="rounded-full bg-muted-foreground/15 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">{theme.projects.length}</span>
    </button>
  );
}

export default function DoneBundles({ bundles, openProject, studentId }: Props) {
  const key = studentId === undefined ? 'board.done' : `board.${studentId}.done`;
  const [openUnit, setOpenUnit] = useRememberedState<string | false>(`${key}.unit`, false);
  const [openTheme, setOpenTheme] = useRememberedState<string | false>(`${key}.theme`, false);
  if (bundles.units.length === 0 && bundles.themes.length === 0) return null;
  const toggleTheme = (id: string) => setOpenTheme(openTheme === id ? false : id);

  return (
    <div className="flex flex-col gap-2 px-2 pb-2">
      {bundles.units.length > 0 && (
        <ul aria-label="Valmiit tutkinnon osat" className="flex flex-col gap-2">
          {bundles.units.map(({ unit, progress, themes }) => {
            const id = String(unit.id);
            const isOpen = openUnit === id;
            const accepted = themes.reduce((ids, t) => { t.projects.forEach(p => ids.add(String(p.parentProject.id))); return ids; }, new Set<string>()).size;
            return (
              <li key={unit.id} className={cn('rounded-lg border border-purple-600/30 bg-card dark:border-purple-400/30', isOpen && 'shadow-sm')}>
                <button
                  onClick={() => { setOpenUnit(isOpen ? false : id); setOpenTheme(false); }}
                  aria-expanded={isOpen}
                  className="flex w-full items-start gap-2 rounded-lg p-3 text-left hover:bg-accent"
                >
                  <ChevronDown className={cn('mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200', !isOpen && '-rotate-90')} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <AcceptedIcon />
                      <span className="block text-sm font-semibold">{unit.name}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {progress.competencesDone ? 'Tutkinnon osan osaamiset kuitattu' : 'Tutkinnon osan projektit tehty'}
                      {' · '}{projectCount(accepted)} hyväksytty
                    </span>
                    <UnitProgressBar unitName={unit.name} progress={progress} className="mt-2" />
                  </span>
                </button>
                {isOpen && (
                  <div className="space-y-0.5 border-t px-1 py-1">
                    {themes.length === 0 && <p className="p-2 text-sm text-muted-foreground">Ei hyväksyttyjä projekteja: osaamiset on kuitattu muuten.</p>}
                    {themes.map(theme => {
                      const themeId = `${unit.id}-${theme.part.id}`;
                      return (
                        <div key={theme.part.id}>
                          <ThemeToggle theme={theme} open={openTheme === themeId} onToggle={() => toggleTheme(themeId)} />
                          {openTheme === themeId && <ThemeProjects theme={theme} openProject={openProject} />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {bundles.themes.length > 0 && (
        <ul aria-label="Valmiit teemat" className="flex flex-col gap-2">
          {bundles.themes.map(theme => {
            const themeId = `${theme.unit.id}-${theme.part.id}`;
            return (
              <li key={themeId} className="rounded-lg border border-purple-600/30 bg-card px-1 dark:border-purple-400/30">
                <ThemeToggle theme={theme} open={openTheme === themeId} onToggle={() => toggleTheme(themeId)} context={theme.unit.name} />
                {openTheme === themeId && <ThemeProjects theme={theme} openProject={openProject} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
