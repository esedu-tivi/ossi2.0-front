// Starting a project: the student can write a plan, which is saved with the project
// (issue #43). The report is written later in the project dialog.
import React, { useEffect, useState } from 'react';
import { useApolloClient, useMutation } from '@apollo/client';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import PlateEditor from '@/components/common/plate-editor';
import { useAlerts } from '@/context/use-alerts';
import { hasRichTextContent } from '@/lib/rich-text';
import { BaseProject } from '../../../types';
import { ASSIGN_STUDENT_PROJECT } from '../../../graphql/AssignStudentProject';
import { UPDATE_STUDENT_PROJECT } from '../../../graphql/UpdateStudentProject';
import { GET_STUDENT_PROJECTS } from '../../../graphql/GetStudentProjects';
import ProjectDescription from './ProjectDescription';

interface StudentAssignProjectProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  project: BaseProject | null;
  /** After starting, e.g. to open a quick test's questions at once. */
  onStarted?: (project: BaseProject) => void;
}

type Response = { success: boolean; message: string | null } | null | undefined;

const StudentAssignProject: React.FC<StudentAssignProjectProps> = ({ open, onClose, studentId, project, onStarted }) => {
  const [plan, setPlan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const { addAlert } = useAlerts();
  const [assignProject] = useMutation<{ assignProjectToStudent: Response }>(ASSIGN_STUDENT_PROJECT);
  const [updateProject] = useMutation<{ updateStudentProject: Response }>(UPDATE_STUDENT_PROJECT);
  const client = useApolloClient();

  useEffect(() => {
    if (!open) return;
    setPlan('');
    setError(null);
  }, [open, project]);

  if (!project) {
    return null;
  }

  // A quick test has no plan: its questions open after starting (issue #77).
  const isQuickTest = project.type === 'QUICK_TEST';

  const startProject = async () => {
    setError(null);
    setSaving(true);
    try {
      const { data } = await assignProject({ variables: { studentId, projectId: project.id } });
      const assigned = data?.assignProjectToStudent;
      if (!assigned?.success) {
        setError(assigned?.message ?? 'Projektin aloitus epäonnistui.');
        return;
      }
      if (hasRichTextContent(plan)) {
        const { data: saved } = await updateProject({
          variables: { studentId, projectId: project.id, update: { projectPlan: plan } },
        });
        if (!saved?.updateStudentProject?.success) {
          addAlert(`Projekti aloitettiin, mutta suunnitelmaa ei tallennettu: ${saved?.updateStudentProject?.message ?? 'tuntematon virhe'}`, 'error', true);
        }
      }
      await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
      addAlert(`${isQuickTest ? 'Pikatesti' : 'Projekti'} ${project.name} aloitettu.`, 'success');
      onClose();
      onStarted?.(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader className="flex flex-row items-center justify-between gap-2">
          <DialogTitle className="flex-1">{project.name}</DialogTitle>
          <DialogDescription className="sr-only">Projektin aloitus ja suunnitelma</DialogDescription>
          <Button variant="outline" size="sm" onClick={() => setDescriptionOpen(true)}>
            <BookOpen className="h-4 w-4" /> Projektin kuvaus
          </Button>
        </DialogHeader>
        {isQuickTest ? (
          <p className="text-sm">
            Pikatestissä vastataan monivalintakysymyksiin, ja vastaukset tarkistetaan heti. Kun tulos on riittävä,
            pikatesti hyväksytään. Voit yrittää uudelleen niin monta kertaa kuin tarvitset.
          </p>
        ) : (
        <div className="space-y-2">
          <PlateEditor
            height={220}
            label="Suunnitelma"
            value={plan}
            onChange={setPlan}
          />
          <p className="text-sm text-muted-foreground">
            Suunnitelman voi kirjoittaa nyt tai myöhemmin. Raportti kirjoitetaan projektin lopuksi.
          </p>
        </div>
        )}
        <DialogFooter className="items-center gap-2">
          {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          <Button onClick={startProject} disabled={saving}>{saving ? 'Aloitetaan...' : isQuickTest ? 'Aloita pikatesti' : 'Aloita projekti'}</Button>
        </DialogFooter>
      </DialogContent>
      <ProjectDescription project={project} descriptionOpen={descriptionOpen} onClose={() => setDescriptionOpen(false)} />
    </Dialog>
  );
};

export default StudentAssignProject;
