// A project as the student sees it (issue #60): its name, themes and estimated duration, the
// student's status, description and materials. Shown on the student's project page and in a
// teacher's preview of a project being edited, where nothing leads anywhere.
import { Link } from 'react-router-dom';
import RichText from '@/components/common/RichText';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { storedTextToHtml } from '@/lib/rich-text';
import type { ProjectStatus } from '@/types';
import StudentProjectStatus from './StudentProjectStatus';

export interface ProjectViewData {
  /** None for a project not saved yet. */
  id?: string;
  name: string;
  /** As stored: Markdown, or HTML in it. */
  description: string | null;
  materials: string | null;
  duration: number | null;
  themes: { id: string; name: string }[];
}

interface ProjectViewProps {
  project: ProjectViewData;
  status?: ProjectStatus;
  preview?: boolean;
}

const ProjectView = ({ project, status, preview = false }: ProjectViewProps) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h1 className="text-2xl font-bold">{project.name || (preview ? 'Nimetön projekti' : '')}</h1>
        <p className="text-sm text-muted-foreground">
          {project.themes.map((theme, index) => (
            <span key={theme.id}>
              {index > 0 && ', '}
              {preview
                ? theme.name
                : <Link to={`/studentdashboard/themes/${theme.id}`} className="underline-offset-4 hover:underline">{theme.name}</Link>}
            </span>
          ))}
          {Number(project.duration) > 0 && ` · arvioitu kesto ${project.duration} päivää`}
        </p>
      </div>
      <StudentProjectStatus projectId={project.id} status={status} preview={preview} />
    </div>
    <Card>
      <CardHeader className="py-3"><CardTitle>Kuvaus</CardTitle></CardHeader>
      <CardContent><RichText text={storedTextToHtml(project.description)} empty="Ei kuvausta." /></CardContent>
    </Card>
    {project.materials && (
      <Card>
        <CardHeader className="py-3"><CardTitle>Materiaalit</CardTitle></CardHeader>
        <CardContent><RichText text={storedTextToHtml(project.materials)} /></CardContent>
      </Card>
    )}
  </div>
);

export default ProjectView;
