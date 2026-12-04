// The student's project actions with their confirmations: returning a project, cancelling
// a return, and cancelling the selection of a project. Used by the project dialog's buttons
// and by moving a project between the front page columns (issue #44).
import { useMutation } from '@apollo/client';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { hasRichTextContent } from '@/lib/rich-text';
import { ProjectStatus, StudentProject } from '@/types';
import { GET_ASSIGNED_PROJECT } from '@/graphql/GetAssignedProject';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import { UNASSIGN_STUDENT_PROJECT } from '@/graphql/UnassignStudentProject';
import { UPDATE_STUDENT_PROJECT } from '@/graphql/UpdateStudentProject';

type Response = { success: boolean; message: string | null } | null | undefined;

/** done: the action was made. error: why it was not (no error when the student cancelled). */
export type ActionResult = { done: boolean; error?: string };

export interface ProjectUpdate {
  projectPlan?: string;
  projectReport?: string;
  projectStatus?: ProjectStatus;
}

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function useStudentProjectActions(studentId: number) {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const { addAlert } = useAlerts();
  const [updateMutation] = useMutation<{ updateStudentProject: Response }>(UPDATE_STUDENT_PROJECT, {
    refetchQueries: [GET_ASSIGNED_PROJECT, GET_STUDENT_PROJECTS],
  });
  const [unassignMutation] = useMutation<{ unassignProjectFromStudent: Response }>(UNASSIGN_STUDENT_PROJECT, {
    refetchQueries: [GET_STUDENT_PROJECTS],
  });

  /** Saves the project. Returns the error message, or null. */
  const saveProject = async (project: StudentProject, update: ProjectUpdate): Promise<string | null> => {
    try {
      const { data } = await updateMutation({ variables: { studentId, projectId: project.parentProject.id, update } });
      const response = data?.updateStudentProject;
      return response?.success ? null : response?.message ?? 'Tallennus epäonnistui.';
    } catch (err) {
      return errorMessage(err);
    }
  };

  /** Returns the project for review, with the plan and report given (unsaved text in the dialog). */
  const returnProject = async (project: StudentProject, fields: ProjectUpdate = {}): Promise<ActionResult> => {
    const report = fields.projectReport ?? project.projectReport;
    const missing = [
      !hasRichTextContent(report) && 'raportti',
      (project.worktimeEntries?.length ?? 0) === 0 && 'työaikakirjaus',
    ].filter(Boolean);
    if (missing.length) {
      return { done: false, error: `Projektia ei voi vielä palauttaa: ${missing.join(' ja ')} ${missing.length > 1 ? 'puuttuvat' : 'puuttuu'}.` };
    }
    const confirmed = await confirm({
      title: project.projectStatus === ProjectStatus.Rejected ? 'Palauta korjattu projekti' : 'Palauta projekti',
      description: 'Projekti lähetetään opettajalle tarkistettavaksi. Palautuksen jälkeen et voi muokata sitä, ellet peru palautusta ennen tarkistusta.',
      confirmText: 'Palauta',
      cancelText: 'Peruuta',
    });
    if (!confirmed) return { done: false };
    const error = await saveProject(project, { ...fields, projectStatus: ProjectStatus.Returned });
    if (error) return { done: false, error };
    addAlert('Projekti palautettu tarkistettavaksi.', 'success');
    return { done: true };
  };

  const cancelReturn = async (project: StudentProject): Promise<ActionResult> => {
    const confirmed = await confirm({
      title: 'Peru palautus',
      description: 'Projekti siirtyy takaisin työn alle, ja voit täydentää sitä ennen kuin palautat sen uudelleen.',
      confirmText: 'Peru palautus',
      cancelText: 'Peruuta',
    });
    if (!confirmed) return { done: false };
    const error = await saveProject(project, { projectStatus: ProjectStatus.Working });
    if (error) return { done: false, error };
    addAlert('Palautus peruttu. Projekti on taas työn alla.', 'success');
    return { done: true };
  };

  const cancelSelection = async (project: StudentProject): Promise<ActionResult> => {
    const entries = project.worktimeEntries?.length ?? 0;
    const worktime = entries > 0 ? `${entries} ${entries === 1 ? 'työaikakirjauksesi' : 'työaikakirjaustasi'}` : '';
    // Quitting a group work removes the student from the team; the others go on (#84).
    const group = project.parentProject.type === 'GROUP';
    const confirmed = await confirm(group ? {
      title: 'Lopeta ryhmätyö',
      description: 'Sinut poistetaan ryhmästä, ja ryhmätyö poistuu Työn alla -listaltasi. Ryhmän muut jäsenet jatkavat '
        + 'ja saavat tiedon lopettamisestasi; yhteinen suunnitelma ja raportti jäävät heille.'
        + (worktime ? ` ${worktime[0].toUpperCase()}${worktime.slice(1)} poistetaan.` : ''),
      confirmText: 'Lopeta ryhmätyö',
      cancelText: 'Peruuta',
    } : {
      title: 'Peru projektin valinta',
      description: 'Projekti poistuu Työn alla -listasta ja palaa valittavien projektien joukkoon. '
        + 'Projektiin kirjoitettu suunnitelma ja raportti'
        + (entries > 0 ? ` sekä ${entries} ${entries === 1 ? 'työaikakirjaus' : 'työaikakirjausta'}` : '')
        + ' poistetaan.',
      confirmText: 'Peru valinta',
      cancelText: 'Peruuta',
    });
    if (!confirmed) return { done: false };
    try {
      const { data } = await unassignMutation({ variables: { studentId, projectId: project.parentProject.id } });
      const response = data?.unassignProjectFromStudent;
      if (!response?.success) return { done: false, error: response?.message ?? 'Projektin valintaa ei voitu perua.' };
    } catch (err) {
      return { done: false, error: errorMessage(err) };
    }
    addAlert(group ? `Lopetit ryhmätyön ${project.parentProject.name}.` : `Projektin ${project.parentProject.name} valinta peruttu.`, 'success');
    return { done: true };
  };

  return { saveProject, returnProject, cancelReturn, cancelSelection, ConfirmDialog };
}
