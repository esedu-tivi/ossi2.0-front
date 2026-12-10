// A theme as the student sees it (issue #60): its name and unit, description, materials and
// projects with the student's status. Shown on the student's theme page and in a teacher's
// preview of a theme being edited, where the projects' buttons lead nowhere.
import RichText from '@/components/common/RichText';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { storedTextToHtml } from '@/lib/rich-text';
import type { ProjectStatus } from '@/types';
import StudentProjectStatus from './StudentProjectStatus';

export interface ThemeViewData {
  name: string;
  unitName?: string | null;
  /** As stored: Markdown, or HTML in it. */
  description: string | null;
  materials: string | null;
  projects: { id: string; name: string }[];
}

interface ThemeViewProps {
  theme: ThemeViewData;
  /** The student's status of a project. */
  statusOf?: (projectId: string) => ProjectStatus | undefined;
  preview?: boolean;
}

const ThemeView = ({ theme, statusOf, preview = false }: ThemeViewProps) => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold">{theme.name || (preview ? 'Nimetön teema' : '')}</h1>
      {theme.unitName && <p className="text-muted-foreground">{theme.unitName}</p>}
    </div>
    <Card>
      <CardHeader className="py-3"><CardTitle>Kuvaus</CardTitle></CardHeader>
      <CardContent><RichText text={storedTextToHtml(theme.description)} empty="Ei kuvausta." /></CardContent>
    </Card>
    {theme.materials && (
      <Card>
        <CardHeader className="py-3"><CardTitle>Materiaalit</CardTitle></CardHeader>
        <CardContent><RichText text={storedTextToHtml(theme.materials)} /></CardContent>
      </Card>
    )}
    <Card>
      <CardHeader className="py-3"><CardTitle>Projektit</CardTitle></CardHeader>
      <CardContent>
        {theme.projects.length === 0
          ? <p className="text-sm text-muted-foreground">Teemassa ei ole projekteja.</p>
          : (
            <ul className="divide-y rounded-md border">
              {theme.projects.map(project => (
                <li key={project.id} className="flex flex-wrap items-center gap-2 p-3">
                  <span className="min-w-0 flex-1 font-medium">{project.name}</span>
                  <StudentProjectStatus projectId={project.id} status={statusOf?.(String(project.id))} preview={preview} />
                </li>
              ))}
            </ul>
          )}
      </CardContent>
    </Card>
  </div>
);

export default ThemeView;
