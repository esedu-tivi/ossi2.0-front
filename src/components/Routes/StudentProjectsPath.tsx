// A student's projects on the teacher's student page, grouped by status. A project opens
// its review page (issue #38), where a returned project is accepted or returned for corrections.
import { useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import ProjectTypeIcon from '@/components/common/ProjectTypeIcon';
import QuizAttempts from '@/components/Quiz/QuizAttempts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMinutes } from '@/lib/worktime';
import { AssignedProject, ProjectStatus, Student } from '../../types';
import { GET_STUDENT_PROJECTS_BY_STUDENT_ID } from '../../graphql/GetStudentProjectsByStudentId';

type Project = AssignedProject & { parentProject: AssignedProject['parentProject'] & { includedInQualificationUnitParts?: { id: string; name: string }[] } };

const SECTIONS: { status: ProjectStatus; title: string; empty: string }[] = [
  { status: ProjectStatus.Returned, title: 'Odottaa tarkistusta', empty: 'Ei palautettuja projekteja.' },
  { status: ProjectStatus.Rejected, title: 'Palautettu korjattavaksi', empty: 'Ei korjattavia projekteja.' },
  { status: ProjectStatus.Working, title: 'Työn alla', empty: 'Ei projekteja työn alla.' },
  { status: ProjectStatus.Accepted, title: 'Hyväksytyt', empty: 'Ei hyväksyttyjä projekteja.' },
];

const worktime = (project: Project) => (project.worktimeEntries ?? []).reduce(
  (sum, entry) => sum + Math.round((new Date(entry.endDate).getTime() - new Date(entry.startDate).getTime()) / 60_000), 0);

const StudentProjectsPath = ({ student }: { student: Student }) => {
  const { studentId } = useParams();
  const { loading, data, error } = useQuery(GET_STUDENT_PROJECTS_BY_STUDENT_ID, { variables: { studentId }, fetchPolicy: 'cache-and-network' });

  if (error) return <p className="p-4 text-destructive">Haku epäonnistui: {error.message}</p>;
  if (loading && !data) return <p className="p-4 text-muted-foreground">Haetaan projekteja...</p>;

  const projects: Project[] = data?.assignedStudentProjects?.assignedProjects ?? [];

  return (
    <Card className="overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-5 text-center">
        <CardTitle className="text-lg font-bold text-foreground">
          {student.firstName} {student.lastName}: projektit
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {SECTIONS.map(section => {
          const rows = projects.filter(project => project.projectStatus === section.status);
          return (
            <section key={section.status} className="space-y-2">
              <h3 className="text-lg font-semibold">{section.title} <span className="text-sm font-normal text-muted-foreground">({rows.length})</span></h3>
              {rows.length === 0
                ? <p className="text-sm text-muted-foreground">{section.empty}</p>
                : (
                  <ul className="divide-y rounded-md border">
                    {rows.map(project => project.parentProject.type === 'QUICK_TEST' ? (
                      // A quick test is not reviewed: its attempts open here (issue #77).
                      <li key={project.parentProject.id}>
                        <details className="group">
                          <summary className="flex cursor-pointer items-center gap-3 px-3 py-2 transition-colors hover:bg-accent">
                            <span className="flex min-w-0 flex-1 items-center gap-1.5">
                              <ProjectTypeIcon type="QUICK_TEST" />
                              <span className="font-medium">{project.parentProject.name}</span>
                              <span className="text-sm text-muted-foreground">· pikatesti</span>
                            </span>
                            <span className="shrink-0 text-sm text-muted-foreground">Yrityskerrat</span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                          </summary>
                          <div className="px-3 pb-3"><QuizAttempts projectId={project.parentProject.id} studentId={student.id} /></div>
                        </details>
                      </li>
                    ) : (
                      <li key={project.parentProject.id}>
                        <Link
                          to={`/review/${student.id}/${project.parentProject.id}`}
                          className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="min-w-0 flex-1">
                            <ProjectTypeIcon type={project.parentProject.type} className="mr-1.5 inline" />
                            <span className="font-medium">{project.parentProject.name}</span>
                            {project.parentProject.includedInQualificationUnitParts?.length
                              ? <span className="text-muted-foreground"> · {project.parentProject.includedInQualificationUnitParts.map(part => part.name).join(', ')}</span>
                              : null}
                          </span>
                          <span className="shrink-0 text-sm text-muted-foreground">Työaikaa {formatMinutes(worktime(project))}</span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default StudentProjectsPath;
