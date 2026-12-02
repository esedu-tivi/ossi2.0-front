// The student's project: plan, report and worktime. What the student can do depends on the
// project's status (see the backend's utils/project-status.ts):
//   WORKING   edit, save and return the project for review
//   REJECTED  returned for corrections: the teacher's feedback is shown, edit and return again
//   RETURNED  waiting for review: read only, the return can be cancelled
//   ACCEPTED  read only, with the teacher's feedback

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { CheckCircle2, Clock, Settings, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import PlateEditor from '@/components/common/plate-editor';
import RichText from '@/components/common/RichText';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useAlerts } from '@/context/use-alerts';
import { hasRichTextContent } from '@/lib/rich-text';
import { isEditableStatus } from '@/lib/project-status';
import { ProjectStatus, StudentProject } from '../../../types';
import TimeTrackingTable from './TimeTrackingTable';
import { UPDATE_STUDENT_PROJECT } from '../../../graphql/UpdateStudentProject';
import { GET_STUDENT_PROJECTS } from '../../../graphql/GetStudentProjects';
import { UNASSIGN_STUDENT_PROJECT } from '../../../graphql/UnassignStudentProject';
import ProjectDescription from './ProjectDescription';
import { GET_ASSIGNED_PROJECT } from '../../../graphql/GetAssignedProject';

interface StudentEditProjectProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  projectId: number | null;
  setProjectId: (id: number | null) => void;
}

type UpdateResult = { updateStudentProject: { success: boolean; message: string | null } | null };

const formatDate = (date: string | null | undefined) => (date ? new Date(date).toLocaleDateString('fi-FI') : '');

const StatusBanner = ({ project, onCancelReturn }: { project: StudentProject; onCancelReturn: () => void }) => {
  const reviewer = project.reviewedBy ? ` · ${project.reviewedBy.firstName} ${project.reviewedBy.lastName}` : '';

  if (project.projectStatus === ProjectStatus.Rejected) {
    return (
      <div role="status" className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="h-4 w-4" /> Palautettu korjattavaksi
          <span className="text-sm font-normal">{formatDate(project.reviewedAt)}{reviewer}</span>
        </p>
        <RichText text={project.teacherComment} />
        <p className="text-sm">Korjaa projekti palautteen mukaan ja palauta se uudelleen.</p>
      </div>
    );
  }
  if (project.projectStatus === ProjectStatus.Returned) {
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 p-4">
        <p className="flex items-center gap-2">
          <Clock className="h-4 w-4" />
          <span className="font-semibold">Odottaa tarkistusta</span>
          {project.returnedAt && <span className="text-sm text-muted-foreground">Palautettu {formatDate(project.returnedAt)}</span>}
        </p>
        <Button variant="outline" size="sm" onClick={onCancelReturn}>Peru palautus</Button>
      </div>
    );
  }
  if (project.projectStatus === ProjectStatus.Accepted) {
    return (
      <div role="status" className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-4">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 text-primary" /> Hyväksytty
          <span className="text-sm font-normal text-muted-foreground">{formatDate(project.reviewedAt)}{reviewer}</span>
        </p>
        {hasRichTextContent(project.teacherComment) && <RichText text={project.teacherComment} />}
      </div>
    );
  }
  return null;
};

const StudentEditProject: React.FC<StudentEditProjectProps> = ({ open, onClose, studentId, projectId, setProjectId }) => {
  const [formData, setFormData] = useState({ plan: '', report: '' });
  const [daysUsed, setDaysUsed] = useState(0);
  const [recentlySaved, setRecentlySaved] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The project whose saved plan and report are in formData. The form is filled once per
  // project, so a refetch (e.g. after adding a worktime entry) does not overwrite unsaved text.
  const [loadedProjectId, setLoadedProjectId] = useState<number | null>(null);

  const { confirm, ConfirmDialog } = useConfirmDialog();
  const { addAlert } = useAlerts();

  const { data, loading } = useQuery(GET_ASSIGNED_PROJECT, { variables: { projectId }, skip: projectId === null });

  const [unassignProject] = useMutation(UNASSIGN_STUDENT_PROJECT, { refetchQueries: [GET_STUDENT_PROJECTS] });
  const [updateProject] = useMutation<UpdateResult>(UPDATE_STUDENT_PROJECT, {
    refetchQueries: [GET_ASSIGNED_PROJECT, GET_STUDENT_PROJECTS],
  });

  useEffect(() => {
    if (loading || !projectId || !data) {
      return;
    }
    const assignedProject = data.me.user.assignedProjectSingle.project;

    if (loadedProjectId !== projectId) {
      setFormData({ plan: assignedProject.projectPlan ?? '', report: assignedProject.projectReport ?? '' });
      setLoadedProjectId(projectId);
      setError(null);
    }

    let timeDifference = 0;
    if (assignedProject.deadline && assignedProject.startDate) {
      timeDifference = (assignedProject.deadline?.valueOf() - assignedProject.startDate?.valueOf()) - (assignedProject.deadline?.valueOf() - new Date().valueOf());
    }
    setDaysUsed(Math.floor(timeDifference / 1000 / 60 / 60 / 24));
  }, [data, loading, projectId, loadedProjectId]);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  if (loading || !projectId || !data) {
    return null;
  }
  const project: StudentProject = data.me.user.assignedProjectSingle.project;
  // The editors read their content when they are created, so they are created only
  // after the saved plan and report of this project are in formData.
  const formLoaded = loadedProjectId === projectId;
  const editable = isEditableStatus(project.projectStatus);

  const handleChange = (content: string, field: 'plan' | 'report') => {
    setFormData(prev => ({ ...prev, [field]: content }));
  };

  /** Saves the plan and report, optionally with a new status. Returns the error message, or null. */
  const saveProject = async (projectStatus?: ProjectStatus): Promise<string | null> => {
    if (!formLoaded) return null;
    const update = editable
      ? { projectPlan: formData.plan, projectReport: formData.report, ...(projectStatus ? { projectStatus } : {}) }
      : { projectStatus };
    try {
      const { data: result } = await updateProject({ variables: { studentId, projectId: project.parentProject.id, update } });
      const response = result?.updateStudentProject;
      return response?.success ? null : response?.message ?? 'Tallennus epäonnistui.';
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  };

  const handleSave = async () => {
    setError(null);
    const message = await saveProject();
    if (message) return setError(message);
    setRecentlySaved(true);
    setTimeout(() => setRecentlySaved(false), 5000);
  };

  const handleClose = async () => {
    if (editable) {
      const message = await saveProject();
      if (message) addAlert(`Muutoksia ei tallennettu: ${message}`, 'error');
    }
    onClose();
  };

  const handleReturn = async () => {
    setError(null);
    const missing = [
      !hasRichTextContent(formData.report) && 'raportti',
      (project.worktimeEntries?.length ?? 0) === 0 && 'työaikakirjaus',
    ].filter(Boolean);
    if (missing.length) {
      return setError(`Projektia ei voi vielä palauttaa: ${missing.join(' ja ')} ${missing.length > 1 ? 'puuttuvat' : 'puuttuu'}.`);
    }
    const confirmed = await confirm({
      title: project.projectStatus === ProjectStatus.Rejected ? 'Palauta korjattu projekti' : 'Palauta projekti',
      description: 'Projekti lähetetään opettajalle tarkistettavaksi. Palautuksen jälkeen et voi muokata sitä, ellet peru palautusta ennen tarkistusta.',
      confirmText: 'Palauta',
      cancelText: 'Peruuta',
    });
    if (!confirmed) return;
    const message = await saveProject(ProjectStatus.Returned);
    if (message) return setError(message);
    addAlert('Projekti palautettu tarkistettavaksi.', 'success');
    onClose();
  };

  const handleCancelReturn = async () => {
    setError(null);
    const confirmed = await confirm({
      title: 'Peru palautus',
      description: 'Projekti siirtyy takaisin työn alle, ja voit täydentää sitä ennen kuin palautat sen uudelleen.',
      confirmText: 'Peru palautus',
      cancelText: 'Peruuta',
    });
    if (!confirmed) return;
    const message = await saveProject(ProjectStatus.Working);
    if (message) return setError(message);
    addAlert('Palautus peruttu. Projekti on taas työn alla.', 'success');
  };

  const handleCancelProject = async () => {
    setMenuOpen(false);
    const confirmed = await confirm({
      title: 'Peruuta projekti',
      description: 'Haluatko varmasti peruuttaa projektin?',
      confirmText: 'Kyllä',
      cancelText: 'Ei',
    });
    if (confirmed) {
      setProjectId(null);
      await unassignProject({ variables: { studentId, projectId: project.parentProject.id } });
      onClose();
    }
  };

  const progressPercent = project.parentProject.duration > 0
    ? Math.min(100, (100 / project.parentProject.duration) * daysUsed)
    : 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>{project.parentProject.name}</DialogTitle>
          <DialogDescription className="sr-only">Projektin suunnitelma, raportti ja työaikakirjaukset</DialogDescription>
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Projektin asetukset"
            >
              <Settings className="h-5 w-5" />
            </Button>
            {menuOpen && (
              <div className="absolute right-0 top-full z-50 mt-1 min-w-[200px] rounded-md border bg-popover p-1 shadow-md">
                <button
                  className="w-full rounded-sm px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                  onClick={() => { setDescriptionOpen(true); setMenuOpen(false); }}
                  aria-label="Avaa projektin kuvaus"
                >
                  Projektin kuvaus
                </button>
                {project.projectStatus === ProjectStatus.Working && (
                  <button
                    className="w-full rounded-sm px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-accent"
                    onClick={handleCancelProject}
                    aria-label="Peruuta projekti"
                  >
                    Peruuta projekti
                  </button>
                )}
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <StatusBanner project={project} onCancelReturn={handleCancelReturn} />

          {editable && formLoaded && (
            <div key={projectId} className="flex flex-col gap-4 md:flex-row">
              <div className="flex-1">
                <PlateEditor
                  height={300}
                  label="Suunnitelma"
                  value={formData.plan}
                  onChange={(content) => handleChange(content, 'plan')}
                />
              </div>
              <div className="flex-1">
                <PlateEditor
                  height={300}
                  label="Raportti"
                  value={formData.report}
                  onChange={(content) => handleChange(content, 'report')}
                />
              </div>
            </div>
          )}
          {!editable && (
            <div className="grid gap-4 md:grid-cols-2">
              <section className="space-y-2">
                <h3 className="font-semibold">Suunnitelma</h3>
                <RichText className="rounded-md border p-3" text={project.projectPlan} empty="Ei suunnitelmaa." />
              </section>
              <section className="space-y-2">
                <h3 className="font-semibold">Raportti</h3>
                <RichText className="rounded-md border p-3" text={project.projectReport} empty="Ei raporttia." />
              </section>
            </div>
          )}

          {project.projectStatus === ProjectStatus.Working && hasRichTextContent(project.teacherComment) && (
            <section className="space-y-1">
              <h3 className="font-semibold text-muted-foreground">Opettajan aiempi palaute</h3>
              <RichText text={project.teacherComment} />
            </section>
          )}

          <TimeTrackingTable project={project} studentId={studentId} />

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          {editable && (
            <div className="space-y-3 pt-2">
              <p className="text-sm">
                Projektiin käytetty aika: {daysUsed}/{project.parentProject.duration} päivää
              </p>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex flex-col gap-2">
                  {recentlySaved && <p className="text-sm text-muted-foreground">Tallennettu</p>}
                  <Button variant="outline" onClick={handleSave}>Tallenna muutokset</Button>
                </div>
                <Button onClick={handleReturn}>
                  {project.projectStatus === ProjectStatus.Rejected ? 'Palauta korjattu projekti' : 'Palauta projekti'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>

      <ProjectDescription
        project={project.parentProject}
        descriptionOpen={descriptionOpen}
        onClose={() => setDescriptionOpen(false)}
      />
      <ConfirmDialog />
    </Dialog>
  );
};

export default StudentEditProject;
