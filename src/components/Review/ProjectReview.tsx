// Reviewing a student's returned project (issue #38): the plan, the report and the worktime,
// and accepting the project or returning it for corrections with feedback. The student is
// notified of the review. Acknowledging the project's osaamiset is added later (#61, #62).

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Undo2 } from 'lucide-react';
import BackButton from '@/components/common/back-button';
import PlateEditor from '@/components/common/plate-editor';
import RichText from '@/components/common/RichText';
import QuizAttempts from '@/components/Quiz/QuizAttempts';
import ReviewTeam from '@/components/Teams/ReviewTeam';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { hasRichTextContent } from '@/lib/rich-text';
import { formatMinutes } from '@/lib/worktime';
import { ProjectStatus } from '@/types';
import { CHANGE_PROJECT_STATUS, GET_PROJECT_REVIEW } from '@/graphql/ProjectReview';
import { GET_PROJECTS_TO_REVIEW } from '@/graphql/ProjectsToReview';
import { GET_STUDENT_PROJECTS_BY_STUDENT_ID } from '@/graphql/GetStudentProjectsByStudentId';

interface ReviewProject {
  projectId: string;
  projectStatus: ProjectStatus;
  projectPlan: string | null;
  projectReport: string | null;
  teacherComment: string | null;
  returnedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: { firstName: string; lastName: string } | null;
  parentProject: { id: string; name: string; type?: string | null; duration: number | null; includedInQualificationUnitParts: { id: string; name: string }[] };
  worktimeEntries: { id: string; startDate: string; endDate: string; description: string | null }[] | null;
}

interface ReviewData {
  student: { student: { id: string; firstName: string; lastName: string; groupId: string | null } | null } | null;
  assignedStudentProjects: { success: boolean; assignedProjects: ReviewProject[] | null } | null;
}

const STATUS_LABEL: Record<string, string> = {
  [ProjectStatus.Working]: 'Työn alla',
  [ProjectStatus.Returned]: 'Odottaa tarkistusta',
  [ProjectStatus.Rejected]: 'Palautettu korjattavaksi',
  [ProjectStatus.Accepted]: 'Hyväksytty',
};

const date = (value: string | null) => (value ? new Date(value).toLocaleDateString('fi-FI') : '');
const time = (value: string) => new Date(value).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' });
const minutes = (entry: { startDate: string; endDate: string }) =>
  Math.round((new Date(entry.endDate).getTime() - new Date(entry.startDate).getTime()) / 60_000);

const ProjectReview = () => {
  const { studentId, projectId } = useParams();
  const navigate = useNavigate();
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  // A counselor (opo) sees the project but does not review it.
  const { canReview: mayReview } = useTeacherRole();
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, loading, error: loadError } = useQuery<ReviewData>(GET_PROJECT_REVIEW, {
    variables: { studentId },
    fetchPolicy: 'network-only',
  });
  const [changeStatus] = useMutation<{ changeProjectStatus: { success: boolean; message: string | null } | null }>(CHANGE_PROJECT_STATUS, {
    refetchQueries: [GET_PROJECTS_TO_REVIEW, GET_PROJECT_REVIEW, GET_STUDENT_PROJECTS_BY_STUDENT_ID],
  });

  if (loadError) return <p className="p-4 text-destructive">Haku epäonnistui: {loadError.message}</p>;
  if (loading || !data) return <p className="p-4 text-muted-foreground">Haetaan projektia...</p>;

  const student = data.student?.student;
  const project = data.assignedStudentProjects?.assignedProjects?.find(p => String(p.parentProject.id) === projectId);
  if (!student || !project) {
    return (
      <div className="space-y-2">
        <BackButton />
        <p className="text-muted-foreground">Opiskelija ei ole valinnut tätä projektia, tai valinta on peruttu.</p>
      </div>
    );
  }

  const entries = [...(project.worktimeEntries ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const total = entries.reduce((sum, entry) => sum + minutes(entry), 0);
  const canReview = mayReview && project.projectStatus === ProjectStatus.Returned;
  const themes = project.parentProject.includedInQualificationUnitParts.map(theme => theme.name).join(', ');

  const review = async (status: ProjectStatus.Accepted | ProjectStatus.Rejected) => {
    setError(null);
    if (status === ProjectStatus.Rejected && !hasRichTextContent(feedback)) {
      return setError('Kirjoita palaute: mitä opiskelijan pitää korjata.');
    }
    const confirmed = await confirm(status === ProjectStatus.Accepted
      ? { title: 'Hyväksy projekti', description: `${student.firstName} ${student.lastName} saa ilmoituksen hyväksynnästä${hasRichTextContent(feedback) ? ' ja palautteesi' : ''}.`, confirmText: 'Hyväksy', cancelText: 'Peruuta' }
      : { title: 'Palauta korjattavaksi', description: `${student.firstName} ${student.lastName} saa palautteesi ja voi korjata ja palauttaa projektin uudelleen.`, confirmText: 'Palauta korjattavaksi', cancelText: 'Peruuta' });
    if (!confirmed) return;

    setSaving(true);
    try {
      const { data: result } = await changeStatus({
        variables: { projectId: project.parentProject.id, studentId: student.id, status, teacherComment: hasRichTextContent(feedback) ? feedback : null },
      });
      const response = result?.changeProjectStatus;
      if (!response?.success) return setError(response?.message ?? 'Tallennus epäonnistui.');
      addAlert(status === ProjectStatus.Accepted ? 'Projekti hyväksytty.' : 'Projekti palautettu korjattavaksi.', 'success');
      navigate('/teacherdashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <BackButton />
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{project.parentProject.name}</h1>
          <Badge variant={canReview ? 'default' : 'secondary'}>{STATUS_LABEL[project.projectStatus] ?? project.projectStatus}</Badge>
        </div>
        <p className="text-muted-foreground">
          {student.firstName} {student.lastName}{student.groupId && ` · ${student.groupId}`}
          {themes && ` · ${themes}`}
        </p>
        {project.parentProject.type === 'GROUP' && <ReviewTeam projectId={project.parentProject.id} studentId={student.id} />}
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          {project.returnedAt && <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> Palautettu {date(project.returnedAt)}</span>}
          <span>Työaikaa {formatMinutes(total)}{Number(project.parentProject.duration) > 0 ? ` · arvioitu kesto ${project.parentProject.duration} päivää` : ''}</span>
        </p>
      </div>

      {project.parentProject.type === 'TEST' || project.parentProject.type === 'QUICK_TEST' ? (
        // A test is reviewed by its answers, the open ones too (#78).
        <Card>
          <CardHeader className="py-3"><CardTitle>Vastaukset</CardTitle></CardHeader>
          <CardContent><QuizAttempts projectId={project.parentProject.id} studentId={student.id} openLatest /></CardContent>
        </Card>
      ) : (
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="py-3"><CardTitle>Suunnitelma</CardTitle></CardHeader>
          <CardContent><RichText text={project.projectPlan} empty="Ei suunnitelmaa." /></CardContent>
        </Card>
        <Card>
          <CardHeader className="py-3"><CardTitle>Raportti</CardTitle></CardHeader>
          <CardContent><RichText text={project.projectReport} empty="Ei raporttia." /></CardContent>
        </Card>
      </div>
      )}

      <Card>
        <CardHeader className="py-3"><CardTitle>Työaikakirjaukset</CardTitle></CardHeader>
        <CardContent>
          {entries.length === 0
            ? <p className="text-sm text-muted-foreground">Ei kirjauksia.</p>
            : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Päivä</TableHead>
                      <TableHead>Aika</TableHead>
                      <TableHead className="text-right">Kesto</TableHead>
                      <TableHead>Kuvaus</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map(entry => (
                      <TableRow key={entry.id}>
                        <TableCell className="tabular-nums">{date(entry.startDate)}</TableCell>
                        <TableCell className="tabular-nums">{time(entry.startDate)}–{time(entry.endDate)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMinutes(minutes(entry))}</TableCell>
                        <TableCell className="whitespace-normal">{entry.description}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={2} className="font-semibold">Yhteensä</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatMinutes(total)}</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
        </CardContent>
      </Card>

      {hasRichTextContent(project.teacherComment) && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle>
              {canReview ? 'Aiempi palaute' : 'Palaute'}
              {project.reviewedAt && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {date(project.reviewedAt)}{project.reviewedBy && ` · ${project.reviewedBy.firstName} ${project.reviewedBy.lastName}`}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent><RichText text={project.teacherComment} /></CardContent>
        </Card>
      )}

      {canReview ? (
        <Card>
          <CardHeader className="py-3"><CardTitle>Tarkistus</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <PlateEditor height={180} label="Palaute opiskelijalle" value={feedback} onChange={setFeedback} />
            <p className="text-sm text-muted-foreground">Palaute on vapaaehtoinen hyväksyttäessä ja pakollinen, kun projekti palautetaan korjattavaksi.</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => review(ProjectStatus.Rejected)} disabled={saving}>
                <Undo2 className="h-4 w-4" /> Palauta korjattavaksi
              </Button>
              <Button onClick={() => review(ProjectStatus.Accepted)} disabled={saving}>
                <CheckCircle2 className="h-4 w-4" /> Hyväksy
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border bg-muted/40 p-3 text-sm">
          {project.projectStatus === ProjectStatus.Accepted && `Projekti on hyväksytty ${date(project.reviewedAt)}.`}
          {project.projectStatus === ProjectStatus.Rejected && 'Projekti on palautettu korjattavaksi. Voit tarkistaa sen, kun opiskelija palauttaa sen uudelleen.'}
          {project.projectStatus === ProjectStatus.Working && 'Projekti on työn alla. Voit tarkistaa sen, kun opiskelija palauttaa sen.'}
          {!mayReview && project.projectStatus === ProjectStatus.Returned && 'Projekti odottaa opettajan tarkistusta.'}
        </p>
      )}
      <ConfirmDialog />
    </div>
  );
};

export default ProjectReview;
