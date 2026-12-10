// A student's project board on the teacher's student page: the same columns the student sees,
// without dragging. A started project opens its review page and a quick test its attempts; a
// project not started yet opens the project itself. A reviewing teacher marks projects done
// before OSSI 2 (e.g. in the old OSSI) done.
import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { DragDropContext } from '@hello-pangea/dnd';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import QuizAttempts from '@/components/Quiz/QuizAttempts';
import { GET_STUDENT_BOARD } from '@/graphql/GetStudentBoard';
import ProjectBoard from './studentDashboard/ProjectBoard';
import { type StudentUnit } from './studentDashboard/StudentInactiveProjectList';
import { type BaseProject, type StudentProject } from '../../types';
import { Button } from '@/components/ui/button';
import { ListChecks } from 'lucide-react';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import MarkProjectsDoneDialog from '@/components/CompletedProjects/MarkProjectsDoneDialog';

interface BoardData {
  student: { success: boolean; student: { id: string; firstName: string; lastName: string; assignedProjects: StudentProject[] | null; assignedQualificationUnits: StudentUnit[] | null; completedQualificationUnitIds?: string[] | null } | null } | null;
}

const TeacherStudentBoard = ({ studentId }: { studentId: string }) => {
  const navigate = useNavigate();
  const [quickTest, setQuickTest] = useState<BaseProject | null>(null);
  const [markingDone, setMarkingDone] = useState(false);
  const { canReview } = useTeacherRole();
  // Not from the cache: a project's test lock there may be another student's.
  const { data, loading, error } = useQuery<BoardData>(GET_STUDENT_BOARD, { variables: { studentId }, fetchPolicy: 'network-only' });

  if (error) return <p className="p-4 text-destructive">Haku epäonnistui: {error.message}</p>;
  if (loading && !data) return <p className="p-4 text-muted-foreground">Haetaan projekteja...</p>;
  const student = data?.student?.student;
  if (!student) return <p className="p-4 text-muted-foreground">Opiskelijaa ei löytynyt.</p>;

  const assignedProjects = student.assignedProjects ?? [];

  const openAssigned = (projectId: number) => {
    const project = assignedProjects.find(p => p.parentProject.id === projectId)?.parentProject;
    if (project?.type === 'QUICK_TEST') setQuickTest(project);
    else navigate(`/review/${student.id}/${projectId}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {student.firstName} {student.lastName} näkee projektinsa tällaisena seinänä. Avaa aloitettu projekti arvioitavaksi tai aloittamaton projekti nähdäksesi sen.
        </p>
        {canReview && (
          <Button size="sm" variant="outline" onClick={() => setMarkingDone(true)}>
            <ListChecks className="size-4" />Kuittaa aiemmin tehtyjä
          </Button>
        )}
      </div>
      {/* The columns need a drag context even though nothing is dragged here. */}
      <DragDropContext onDragEnd={() => undefined}>
        <ProjectBoard
          units={student.assignedQualificationUnits ?? []}
          assignedProjects={assignedProjects}
          onOpenAvailable={project => navigate(`/teacherprojects/${project.id}`)}
          onOpenAssigned={openAssigned}
          studentId={student.id}
          completedUnitIds={student.completedQualificationUnitIds ?? []}
        />
      </DragDropContext>
      {canReview && (
        <MarkProjectsDoneDialog
          open={markingDone}
          onOpenChange={setMarkingDone}
          studentId={student.id}
          studentName={`${student.firstName} ${student.lastName}`}
          units={student.assignedQualificationUnits ?? []}
          assignedProjects={assignedProjects}
        />
      )}
      <Dialog open={quickTest !== null} onOpenChange={open => !open && setQuickTest(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{quickTest?.name}</DialogTitle>
            <DialogDescription>Pikatestin yrityskerrat</DialogDescription>
          </DialogHeader>
          {quickTest && <QuizAttempts projectId={quickTest.id} studentId={student.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TeacherStudentBoard;
