// A teacher's page of a student's internship: its details, editing and removing it, the
// login link to the job supervisor, the work diary (työpäiväkirja), where a teacher
// comments on the workdays and changes and removes their own comments, and the osaamiset of
// the unit with the job supervisor's marks and comments. A counselor (opo) reads the diary
// and acknowledges osaamiset.
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery } from "@apollo/client"
import { ArrowLeft, Mail, MessageSquarePlus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import TeacherInternshipCompetences from "@/components/Internship/TeacherInternshipCompetences"
import AppDialog from "@/components/common/app-dialog"
import RichText from "@/components/common/RichText"
import InternshipForm from "@/components/InternshipForm"
import DiaryWorkdays, { DiarySummary } from "@/components/InternshipDiary/DiaryWorkdays"
import CommentForm from "@/components/InternshipDiary/CommentForm"
import type { DiaryComment, DiaryWorkday } from "@/components/InternshipDiary/diary-types"
import { useAlerts } from "@/context/use-alerts"
import { useConfirmDialog } from "@/hooks/useConfirmDialog"
import { useJobSupervisorAccess } from "@/hooks/useJobSupervisorAccess"
import { useTeacherRole } from "@/hooks/useTeacherRole"
import { GET_STUDENT } from "@/graphql/GetStudent"
import { GET_STUDENT_INTERNSHIPS } from "@/graphql/GetStudentInternships"
import { EDIT_INTERNSHIP } from "@/graphql/EditInternship"
import { DELETE_INTERNSHIP } from "@/graphql/DeleteInternship"
import { GET_WORKTIME_ENTRIES } from "@/graphql/Worktime"
import { CREATE_TEACHER_DIARY_COMMENT, DELETE_TEACHER_DIARY_COMMENT, UPDATE_TEACHER_DIARY_COMMENT } from "@/graphql/InternshipDiary"
import type { Student } from "@/types"
import {
  buildInternshipVars,
  getInternshipValidationError,
  getMutationErrorMessage,
  toFormData,
  type InternshipData,
  type InternshipWithoutId,
} from "@/components/Internship/internship-form"

type Result = { status: number; success: boolean; message: string | null } | null | undefined

const date = (value: string | Date | null | undefined) => (value ? new Date(value).toLocaleDateString("fi-FI") : "")

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-3">
    <dt className="text-muted-foreground">{label}</dt>
    <dd>{children || "–"}</dd>
  </div>
)

const TeacherInternship = () => {
  const { studentId, internshipId } = useParams()
  const navigate = useNavigate()
  const { addAlert } = useAlerts()
  const { confirm, ConfirmDialog } = useConfirmDialog()
  const { sendLink } = useJobSupervisorAccess(confirm)
  const { canReview, userId, role } = useTeacherRole()
  const backPath = `/teacherdashboard/students/${studentId}?tab=internships`

  const { data: studentData } = useQuery(GET_STUDENT, { variables: { studentId }, skip: !studentId })
  const student: Student | undefined = studentData?.student?.student
  const internshipsQuery = { query: GET_STUDENT_INTERNSHIPS, variables: { studentId } }
  const { data, loading, error } = useQuery(GET_STUDENT_INTERNSHIPS, { variables: { studentId }, skip: !studentId, fetchPolicy: "cache-and-network" })
  const internship: InternshipData | undefined = (data?.internships?.internships ?? [])
    .find((row: InternshipData) => String(row.id) === internshipId)

  const entriesQuery = { query: GET_WORKTIME_ENTRIES, variables: { studentId, internshipId } }
  const { data: diaryData, loading: diaryLoading, error: diaryError } = useQuery<{ worktimeEntries: { success: boolean; entries: DiaryWorkday[] | null } | null }>(
    GET_WORKTIME_ENTRIES, { variables: { studentId, internshipId }, skip: !studentId || !internshipId, fetchPolicy: "cache-and-network" })
  const workdays = diaryData?.worktimeEntries?.entries ?? []

  const [editInternship] = useMutation(EDIT_INTERNSHIP, { refetchQueries: [internshipsQuery], awaitRefetchQueries: true })
  const [deleteInternship] = useMutation(DELETE_INTERNSHIP)
  const commentOptions = { refetchQueries: [entriesQuery], awaitRefetchQueries: true }
  const [createComment] = useMutation<{ createTeacherDiaryComment: Result }>(CREATE_TEACHER_DIARY_COMMENT, commentOptions)
  const [updateComment] = useMutation<{ updateTeacherDiaryComment: Result }>(UPDATE_TEACHER_DIARY_COMMENT, commentOptions)
  const [deleteComment] = useMutation<{ deleteTeacherDiaryComment: Result }>(DELETE_TEACHER_DIARY_COMMENT, commentOptions)

  const [formData, setFormData] = useState<InternshipWithoutId | null>(null)
  const [workplaceId, setWorkplaceId] = useState<string | null>(null)
  const [commentingOn, setCommentingOn] = useState<string | null>(null)
  const [editingComment, setEditingComment] = useState<string | null>(null)

  const back = (
    <Button variant="outline" asChild>
      <Link to={backPath}><ArrowLeft /> Harjoittelujaksot</Link>
    </Button>
  )

  if (loading && !data) return <p className="p-4">Ladataan...</p>
  if (error) return <p role="alert" className="p-4">Harjoittelujaksoa ei voitu ladata.</p>
  if (!internship) return <div className="space-y-3">{back}<p>Harjoittelujaksoa ei löytynyt.</p></div>

  const supervisor = internship.workplace?.jobSupervisor ?? null
  const studentName = student ? `${student.firstName} ${student.lastName}` : ""

  const openEdit = () => {
    if (!internship.workplace?.id) return addAlert("Muokkaus epäonnistui: työpaikka puuttuu", "error", true)
    setWorkplaceId(internship.workplace.id)
    setFormData(toFormData(internship, studentId!))
  }

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!formData) return
    const validationError = getInternshipValidationError(formData)
    if (validationError) return addAlert(validationError, "error", true)
    try {
      await editInternship({ variables: { internshipId: internship.id, internship: buildInternshipVars(formData) } })
      addAlert("Harjoittelujakson muutokset tallennettiin.", "success")
      setFormData(null)
    } catch (e) {
      addAlert(`Muokkauksessa tapahtui virhe: ${getMutationErrorMessage(e)}`, "error", true)
    }
  }

  const remove = async () => {
    const confirmed = await confirm({
      title: "Poista harjoittelujakso",
      description: "Harjoittelujakso poistetaan. Opiskelijan kirjaamat työpäivät jäävät hänen työaikaansa ilman harjoittelujaksoa.",
      confirmText: "Poista",
    })
    if (!confirmed) return
    try {
      await deleteInternship({ variables: { internshipId: internship.id }, refetchQueries: [internshipsQuery], awaitRefetchQueries: true })
      addAlert("Harjoittelujakso poistettiin.", "success")
      navigate(backPath)
    } catch (e) {
      addAlert(`Poistamisessa tapahtui virhe: ${getMutationErrorMessage(e)}`, "error", true)
    }
  }

  /** Whether the comment was saved; a failure is told in the form or an alert. */
  const saved = (result: Result) => {
    if (!result?.success && result?.message) addAlert(result.message, "error")
    return !!result?.success
  }

  const removeComment = async (comment: DiaryComment) => {
    const confirmed = await confirm({ title: "Poista kommentti", description: "Poistetaanko kommenttisi?", confirmText: "Poista" })
    if (!confirmed) return
    try {
      saved((await deleteComment({ variables: { id: comment.id } })).data?.deleteTeacherDiaryComment)
    } catch {
      addAlert("Kommentin poisto epäonnistui.", "error")
    }
  }

  const ownComment = (comment: DiaryComment) => canReview && userId !== null && comment.author?.id === userId

  return (
    <div className="space-y-4">
      {back}
      <Card>
        <CardHeader>
          <CardTitle>Harjoittelujakso: {internship.workplace?.name ?? "Työpaikka"}</CardTitle>
          <CardDescription>
            {[studentName, `${date(internship.startDate)}–${date(internship.endDate)}`].filter(Boolean).join(" · ")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <dl className="space-y-2">
            <Detail label="Työpaikka">
              {internship.workplace && <Link to={`/workplaces/${internship.workplace.id}`} className="underline underline-offset-4">{internship.workplace.name}</Link>}
            </Detail>
            <Detail label="Työpaikkaohjaaja">
              {supervisor && (
                <span className="flex flex-wrap gap-x-3">
                  <Link to={`/jobsupervisors/${supervisor.id}`} className="underline underline-offset-4">{supervisor.firstName} {supervisor.lastName}</Link>
                  {supervisor.email && <a href={`mailto:${supervisor.email}`} className="underline underline-offset-4">{supervisor.email}</a>}
                  {supervisor.phoneNumber && <a href={`tel:${supervisor.phoneNumber}`} className="underline underline-offset-4">{supervisor.phoneNumber}</a>}
                </span>
              )}
            </Detail>
            <Detail label="Tutkinnon osa">{internship.qualificationUnit?.name}</Detail>
            <Detail label="Aika">{`${date(internship.startDate)}–${date(internship.endDate)}`}</Detail>
            <Detail label="Opettaja">{internship.teacher && `${internship.teacher.firstName} ${internship.teacher.lastName}`}</Detail>
            <Detail label="Lisätiedot">{internship.info && <RichText text={internship.info} />}</Detail>
          </dl>
          {canReview && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={openEdit}><Pencil /> Muokkaa</Button>
              {supervisor && (
                <Button variant="outline" onClick={() => sendLink(supervisor)}><Mail /> Lähetä kirjautumislinkki ohjaajalle</Button>
              )}
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={remove}><Trash2 /> Poista</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="diary" className="gap-4">
        <TabsList>
          <TabsTrigger value="diary">Työpäiväkirja</TabsTrigger>
          <TabsTrigger value="competences">Osaamiset</TabsTrigger>
        </TabsList>
        <TabsContent value="competences">
          <TeacherInternshipCompetences
            studentId={studentId!}
            internshipId={String(internship.id)}
            canAcknowledge={role === "ADMIN" || role === "TEACHER" || role === "COUNSELOR"}
          />
        </TabsContent>
        <TabsContent value="diary">
          <section className="space-y-3" aria-label="Työpäiväkirja">
            <DiarySummary workdays={workdays} />
            {diaryError || diaryData?.worktimeEntries?.success === false
              ? <p role="alert" className="text-sm text-destructive">Työpäiväkirjaa ei voitu ladata.</p>
              : diaryLoading && !diaryData
                ? <p className="text-sm text-muted-foreground">Ladataan...</p>
                : (
                  <DiaryWorkdays
                    workdays={workdays}
                    emptyText="Opiskelija ei ole vielä kirjannut työpäiviä."
                    commentActions={comment => ownComment(comment) && editingComment !== comment.id && (
                      <span className="flex">
                        <Button variant="ghost" size="icon-sm" aria-label="Muokkaa kommenttia" onClick={() => { setEditingComment(comment.id); setCommentingOn(null) }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Poista kommentti" onClick={() => removeComment(comment)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </span>
                    )}
                    renderComment={comment => editingComment === comment.id ? (
                      <CommentForm
                        initial={comment.content}
                        saveLabel="Tallenna muutokset"
                        onCancel={() => setEditingComment(null)}
                        onSave={async content => {
                          try {
                            const ok = saved((await updateComment({ variables: { id: comment.id, content } })).data?.updateTeacherDiaryComment)
                            if (ok) setEditingComment(null)
                            return ok
                          } catch {
                            return false
                          }
                        }}
                      />
                    ) : null}
                    workdayFooter={workday => !canReview ? null : commentingOn === workday.id ? (
                      <CommentForm
                        saveLabel="Lähetä kommentti"
                        onCancel={() => setCommentingOn(null)}
                        onSave={async content => {
                          try {
                            const ok = saved((await createComment({ variables: { internshipId: internship.id, entryId: workday.id, content } })).data?.createTeacherDiaryComment)
                            if (ok) setCommentingOn(null)
                            return ok
                          } catch {
                            return false
                          }
                        }}
                      />
                    ) : (
                      <Button variant="outline" size="sm" className="mt-3" onClick={() => { setCommentingOn(workday.id); setEditingComment(null) }}>
                        <MessageSquarePlus />
                        Kommentoi
                      </Button>
                    )}
                  />
                )}
          </section>
        </TabsContent>
      </Tabs>

      <AppDialog title="Muokkaa harjoittelujaksoa" open={formData !== null} onClose={open => { if (!open) setFormData(null) }}>
        {formData && student && (
          <InternshipForm
            formData={formData}
            setFormData={setFormData as React.Dispatch<React.SetStateAction<InternshipWithoutId>>}
            student={student}
            formSubmitHandler={saveEdit}
            setWorkplaceId={setWorkplaceId}
            workplaceId={workplaceId}
          />
        )}
      </AppDialog>
      <ConfirmDialog />
    </div>
  )
}

export default TeacherInternship
