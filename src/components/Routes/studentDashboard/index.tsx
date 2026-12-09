import React, { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { useSearchParams } from 'react-router-dom';
import { DragDropContext, type DragStart, type DropResult } from '@hello-pangea/dnd';
import { useAlerts } from '@/context/use-alerts';
import { useStudentProjectActions, type ActionResult } from '@/hooks/useStudentProjectActions';
import { allowedColumns, projectMove, type DropState, type ProjectColumn } from '@/lib/project-moves';
import { BaseProject, StudentProject, ProjectStatus, QualificationUnit } from '../../../types';
import StudentProjectList from './StudentProjectList';
import StudentInactiveProjectList from './StudentInactiveProjectList';
import StudentEditProject from './StudentEditProject';
import { GET_STUDENT_PROJECTS } from '../../../graphql/GetStudentProjects';
import StudentAssignProject from './StudentAssignProject';
import WorktimeCard from './WorktimeCard';
import QuizDialog, { type QuizProject } from '@/components/Quiz/QuizDialog';
import ExternalTaskDialog, { type ExternalProject } from '@/components/External/ExternalTaskDialog';
import { isQuizType } from '@/lib/project-types';
import { AcceptedIcon, ReturnedIcon, WorkingIcon } from './board-status';

const StudentDashboard: React.FC = () => {
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedEditProject, setSelectedEditProject] = useState<number | null>(null);
  const [selectedAssignProject, setSelectedAssignProject] = useState<BaseProject | null>(null);
  // A quick test opens its questions instead of the project dialog (issue #77).
  const [quizProject, setQuizProject] = useState<QuizProject | null>(null);
  // An external task opens its description and status (#80).
  const [externalProject, setExternalProject] = useState<ExternalProject | null>(null);

  // While a project is dragged: its column and the columns it can be dropped on.
  const [dragging, setDragging] = useState<{ from: ProjectColumn; targets: ProjectColumn[] } | null>(null);

  const { loading, data, startPolling, stopPolling } = useQuery(GET_STUDENT_PROJECTS);
  const { addAlert } = useAlerts();
  const actions = useStudentProjectActions(data?.me?.user?.id ?? 0);
  const { ConfirmDialog } = actions;

  useEffect(() => {
    if (loading || !data) {
      startPolling(500);
      return () => {
        stopPolling();
      };
    }

    stopPolling();
    return () => {
      stopPolling();
    };
  }, [loading, data, startPolling, stopPolling]);

  // A link can open a project, e.g. ?project=12 from a notification of a review.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedProject = searchParams.get('project');
  // ?start=12 opens the start of a project, e.g. from a theme page.
  const projectToStart = searchParams.get('start');
  useEffect(() => {
    if (!projectToStart || !data) return;
    const project = (data.me.user.assignedQualificationUnits ?? [])
      .flatMap((unit: QualificationUnit) => unit.parts)
      .flatMap((part: { projects: BaseProject[] }) => part.projects)
      .find((p: BaseProject) => String(p.id) === projectToStart);
    if (project) {
      setSelectedAssignProject(project);
      setAssignOpen(true);
    }
    setSearchParams(params => { params.delete('start'); return params; }, { replace: true });
  }, [projectToStart, data, setSearchParams]);
  useEffect(() => {
    if (!linkedProject || !data) return;
    const assigned = (data.me.user.assignedProjects ?? []).some((p: StudentProject) => String(p.parentProject.id) === linkedProject);
    if (assigned) {
      setSelectedEditProject(Number(linkedProject));
      setEditOpen(true);
    }
    setSearchParams(params => { params.delete('project'); return params; }, { replace: true });
  }, [linkedProject, data, setSearchParams]);

  if (loading || !data) {
    return (
      <p className="p-4 text-muted-foreground">loading</p>
    );
  }

  const assignedQualificationUnits = data.me.user.assignedQualificationUnits || [];
  const assignedProjects = data.me.user.assignedProjects || [];

  const handleOpenEditProject = (project: number) => {
    const assigned = assignedProjects.find((p: StudentProject) => p.parentProject.id === project) as StudentProject | undefined;
    // A quick test or a test opens its questions (#77, #78), with the status and feedback of a test.
    if (assigned?.parentProject.type === 'EXTERNAL') {
      setExternalProject({ ...assigned.parentProject, status: assigned.projectStatus });
      return;
    }
    if (assigned && isQuizType(assigned.parentProject.type)) {
      setQuizProject({ ...assigned.parentProject, status: assigned.projectStatus, teacherComment: assigned.teacherComment });
      return;
    }
    setEditOpen(true);
    setSelectedEditProject(project);
  };

  const handleCloseEditProject = () => {
    setEditOpen(false);
  };

  const handleOpenAssignProject = (project: BaseProject) => {
    setAssignOpen(true);
    setSelectedAssignProject(project);
  };

  const handleCloseAssignProject = () => {
    setAssignOpen(false);
  };

  const unitParts = assignedQualificationUnits.flatMap((u: QualificationUnit) => u.parts);
  // The theme of a project, shown on its card.
  const themeOf = (projectId: number) =>
    unitParts.find((part: { projects: BaseProject[] }) => part.projects.some(p => p.id === projectId))?.name as string | undefined;
  const assignedById = (id: string) =>
    assignedProjects.find((p: StudentProject) => String(p.parentProject.id) === id) as StudentProject | undefined;
  const availableById = (id: string) =>
    unitParts.flatMap((part: { projects: BaseProject[] }) => part.projects).find((p: BaseProject) => String(p.id) === id) as BaseProject | undefined;

  /** The project of a dragged item ("assigned-12" or "available-12"). */
  const draggedProject = (draggableId: string) => {
    const [kind, id] = draggableId.split('-');
    return kind === 'assigned' ? { assigned: assignedById(id) } : { available: availableById(id) };
  };

  const handleDragStart = (start: DragStart) => {
    const { assigned, available } = draggedProject(start.draggableId);
    const from = start.source.droppableId as ProjectColumn;
    // A locked test cannot be started (#78).
    const locked = available?.testAccess?.open === false;
    setDragging({ from, targets: locked ? [] : allowedColumns(from, assigned?.projectStatus, assigned?.parentProject.type) });
  };

  // A drop is a shortcut to the same action as the buttons; the project moves when the
  // projects are fetched again after the action, and stays where it was when cancelled.
  const handleDragEnd = async (result: DropResult) => {
    setDragging(null);
    if (!result.destination) return;
    const from = result.source.droppableId as ProjectColumn;
    const to = result.destination.droppableId as ProjectColumn;
    const { assigned, available } = draggedProject(result.draggableId);
    const move = projectMove(from, to, assigned?.projectStatus, assigned?.parentProject.type);
    if (!move) return;

    let outcome: ActionResult = { done: false };
    if (move === 'assign' && available) return handleOpenAssignProject(available);
    if (!assigned) return;
    if (move === 'return') outcome = await actions.returnProject(assigned);
    if (move === 'cancelReturn') outcome = await actions.cancelReturn(assigned);
    if (move === 'cancelSelection') outcome = await actions.cancelSelection(assigned);
    if (outcome.error) addAlert(outcome.error, 'error');
  };

  // The project's own column stays as it is: dropping it back there does nothing.
  const dropState = (column: ProjectColumn): DropState =>
    dragging === null || column === dragging.from ? null : dragging.targets.includes(column) ? 'allowed' : 'blocked';

  return (
    <div className="space-y-4 p-2">
      <h1 className="py-2 text-center text-2xl font-bold">
        Mukavaa opiskelupäivää {data.me.user.firstName}
      </h1>

      <WorktimeCard studentId={data.me.user.id} projects={assignedProjects} />

      <p className="text-sm text-muted-foreground">
        Voit siirtää projektin sarakkeesta toiseen raahaamalla: aloita, palauta tai peru projekti.
      </p>
      <DragDropContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StudentInactiveProjectList
            title="Projektit"
            units={assignedQualificationUnits}
            projects={assignedProjects}
            openEditProject={handleOpenAssignProject}
            dropState={dropState('available')}
          />
          <StudentProjectList
            title="Työn alla"
            icon={<WorkingIcon />}
            description="Kesken olevat ja korjattavaksi palautetut."
            themeOf={themeOf}
            column="working"
            dropState={dropState('working')}
            projects={[
              // Projects returned for corrections first.
              ...assignedProjects.filter((p: StudentProject) => p.projectStatus === ProjectStatus.Rejected),
              ...assignedProjects.filter((p: StudentProject) => p.projectStatus === ProjectStatus.Working),
            ]}
            openEditProject={handleOpenEditProject}
          />
          <StudentProjectList
            title="Palautetut"
            icon={<ReturnedIcon />}
            description="Odottavat opettajan arviointia."
            themeOf={themeOf}
            column="returned"
            dropState={dropState('returned')}
            projects={assignedProjects.filter((p: StudentProject) => p.projectStatus === ProjectStatus.Returned)}
            openEditProject={handleOpenEditProject}
          />
          <StudentProjectList
            title="Valmiit"
            icon={<AcceptedIcon />}
            description="Hyväksytyt projektit."
            themeOf={themeOf}
            column="accepted"
            dropState={dropState('accepted')}
            projects={assignedProjects.filter((p: StudentProject) => p.projectStatus === ProjectStatus.Accepted)}
            openEditProject={handleOpenEditProject}
          />
        </div>
      </DragDropContext>

      <StudentEditProject open={editOpen} onClose={handleCloseEditProject} studentId={data.me.user.id} projectId={selectedEditProject} setProjectId={setSelectedEditProject} />
      <StudentAssignProject
        open={assignOpen}
        onClose={handleCloseAssignProject}
        studentId={data.me.user.id}
        project={selectedAssignProject}
        onStarted={project => {
          if (isQuizType(project.type)) setQuizProject({ ...project, status: ProjectStatus.Working });
          if (project.type === 'EXTERNAL') setExternalProject({ ...project, status: ProjectStatus.Working });
        }}
      />
      <QuizDialog open={quizProject !== null} onClose={() => setQuizProject(null)} project={quizProject} />
      <ExternalTaskDialog project={externalProject} onClose={() => setExternalProject(null)} />
      <ConfirmDialog />
    </div>
  );
};

export default StudentDashboard;
