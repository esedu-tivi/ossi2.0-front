// The student's project: plan, report and worktime. What the student can do depends on the
// project's status (see the backend's utils/project-status.ts):
//   WORKING   edit, save and return the project for review
//   REJECTED  returned for corrections: the teacher's feedback is shown, edit and return again
//   RETURNED  waiting for review: read only, the return can be cancelled
//   ACCEPTED  read only, with the teacher's feedback

import TeamMembers from '@/components/Teams/TeamMembers';
import { projectSchedule } from '@/lib/project-schedule';
import React, { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { BookOpen, CheckCircle2, Clock, TriangleAlert } from 'lucide-react';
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
import { useAlerts } from '@/context/use-alerts';
import { useStudentProjectActions, type ActionResult } from '@/hooks/useStudentProjectActions';
import { hasRichTextContent } from '@/lib/rich-text';
import { isEditableStatus } from '@/lib/project-status';
import { ProjectStatus, StudentProject } from '../../../types';
import TimeTrackingTable from './TimeTrackingTable';
import ProjectDescription from './ProjectDescription';
import { GET_ASSIGNED_PROJECT } from '../../../graphql/GetAssignedProject';
import { useLogView } from '@/hooks/useLogView';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';

interface StudentEditProjectProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  projectId: number | null;
  setProjectId: (id: number | null) => void;
}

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
  const [error, setError] = useState<string | null>(null);
  // The project whose saved plan and report are in formData. The form is filled once per
  // project, so a refetch (e.g. after adding a worktime entry) does not overwrite unsaved text.
  const [loadedProjectId, setLoadedProjectId] = useState<number | null>(null);

  const { addAlert } = useAlerts();
  const actions = useStudentProjectActions(studentId);
  const { ConfirmDialog } = actions;

  const { data, loading } = useQuery(GET_ASSIGNED_PROJECT, { variables: { projectId }, skip: projectId === null });
  const { holidays } = useSchoolHolidays();
  // Opening the project is logged (#87).
  useLogView(open && projectId !== null ? { action: 'PROJECT_VIEW', projectId } : null);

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

    // The field is deadlineDate: reading 'deadline' left the days at 0.
    setDaysUsed(projectSchedule({ ...assignedProject, duration: assignedProject.parentProject?.duration }, new Date(), holidays).daysUsed);
  }, [data, loading, projectId, loadedProjectId, holidays]);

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

  /** Saves the plan and report. Returns the error message, or null. */
  const saveProject = async (): Promise<string | null> =>
    formLoaded ? actions.saveProject(project, { projectPlan: formData.plan, projectReport: formData.report }) : null;

  /** Shows why an action was not made; closes the dialog when asked. */
  const after = (result: ActionResult, close = false) => {
    if (result.error) setError(result.error);
    else if (result.done && close) onClose();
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
    after(await actions.returnProject(project, { projectPlan: formData.plan, projectReport: formData.report }), true);
  };

  const handleCancelReturn = async () => {
    setError(null);
    after(await actions.cancelReturn(project));
  };

  const handleCancelProject = async () => {
    setError(null);
    const result = await actions.cancelSelection(project);
    if (result.done) setProjectId(null);
    after(result, true);
  };

  const progressPercent = project.parentProject.duration > 0
    ? Math.min(100, (100 / project.parentProject.duration) * daysUsed)
    : 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader className="flex flex-row items-center justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle>{project.parentProject.name}</DialogTitle>
            {project.parentProject.type === 'GROUP' && <TeamMembers projectId={project.parentProject.id} className="text-sm" />}
          </div>
          <DialogDescription className="sr-only">Projektin suunnitelma, raportti ja työaikakirjaukset</DialogDescription>
          <Button variant="outline" size="sm" onClick={() => setDescriptionOpen(true)}>
            <BookOpen className="h-4 w-4" /> Projektin kuvaus
          </Button>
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
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={handleSave}>Tallenna muutokset</Button>
                    {project.projectStatus === ProjectStatus.Working && (
                      <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={handleCancelProject}>
                        {project.parentProject.type === 'GROUP' ? 'Lopeta ryhmätyö' : 'Peru projektin valinta'}
                      </Button>
                    )}
                  </div>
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
