// A job supervisor reads a student's internship diary (työpäiväkirja) and comments on the
// workdays. They can change and remove their own comments. They approve or reject the
// workdays one by one (a rejection with a reason), or approve all the unreviewed ones as
// the student wrote them, and can undo a decision.
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCheck, CircleCheck, CircleX, MessageSquarePlus, Pencil, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import PlateEditor from '@/components/common/plate-editor';
import RichText from '@/components/common/RichText';
import DiaryWorkdays, { DiarySummary } from '@/components/InternshipDiary/DiaryWorkdays';
import type { DiaryComment, DiaryWorkday } from '@/components/InternshipDiary/diary-types';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { hasRichTextContent } from '@/lib/rich-text';
import {
  APPROVE_WORKDAYS, CREATE_DIARY_COMMENT, DELETE_DIARY_COMMENT, REVIEW_WORKDAY, SUPERVISOR_INTERNSHIP, UPDATE_DIARY_COMMENT,
} from '@/graphql/InternshipDiary';
import { SUPERVISOR_HOME } from './supervisor-paths';
import { SESSION_ENDED, useSupervisorSession } from './useSupervisorSession';
import { internshipPeriod, type SupervisorInternshipSummary } from './supervisor-internship';

type Result = { status: number; success: boolean; message: string | null } | null | undefined;

interface CommentFormProps {
  initial?: string;
  label?: string;
  saveLabel: string;
  /** Shown when saved without text. */
  emptyError?: string;
  onSave: (content: string) => Promise<boolean>;
  onCancel: () => void;
}

/** A comment written with the editor; saved only with some text. */
function CommentForm({ initial = '', label = 'Kommentti', saveLabel, emptyError = 'Kirjoita kommentti.', onSave, onCancel }: CommentFormProps) {
  const [content, setContent] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!hasRichTextContent(content)) return setError(emptyError);
    setSaving(true);
    setError(null);
    const ok = await onSave(content);
    setSaving(false);
    if (!ok) setError('Kommentin tallennus epäonnistui.');
  };

  return (
    <div className="mt-3 space-y-2">
      <PlateEditor label={label} height={110} value={content} onChange={setContent} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={save} disabled={saving}>{saving ? 'Tallennetaan…' : saveLabel}</Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={saving}>Peruuta</Button>
      </div>
    </div>
  );
}

export default function SupervisorInternship() {
  const { id } = useParams();
  const { session, loading: sessionLoading, connectionError, endSession } = useSupervisorSession();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const { data, loading, error } = useQuery(SUPERVISOR_INTERNSHIP, { variables: { id }, skip: !session || !id, fetchPolicy: 'cache-and-network' });
  const response = data?.supervisorInternship;

  const refetchQueries = [{ query: SUPERVISOR_INTERNSHIP, variables: { id } }];
  const [createComment] = useMutation<{ createDiaryComment: Result }>(CREATE_DIARY_COMMENT, { refetchQueries, awaitRefetchQueries: true });
  const [updateComment] = useMutation<{ updateDiaryComment: Result }>(UPDATE_DIARY_COMMENT, { refetchQueries, awaitRefetchQueries: true });
  const [deleteComment] = useMutation<{ deleteDiaryComment: Result }>(DELETE_DIARY_COMMENT, { refetchQueries });
  const [reviewWorkday] = useMutation<{ reviewWorkday: Result }>(REVIEW_WORKDAY, { refetchQueries, awaitRefetchQueries: true });
  const [approveWorkdays] = useMutation<{ approveWorkdays: Result & { approved?: number | null } }>(APPROVE_WORKDAYS, { refetchQueries, awaitRefetchQueries: true });

  /** The comment or rejection form open under a workday. */
  const [form, setForm] = useState<{ workdayId: string; kind: 'comment' | 'reject' } | null>(null);
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (response?.status === 401) endSession(SESSION_ENDED);
  }, [response, endSession]);

  /** Whether the save succeeded; an ended session goes to the login. */
  const succeeded = (result: Result) => {
    if (result?.status === 401) endSession(SESSION_ENDED);
    return !!result?.success;
  };

  const back = (
    <Button variant="outline" asChild>
      <Link to={SUPERVISOR_HOME}><ArrowLeft /> Harjoittelujaksot</Link>
    </Button>
  );

  if (sessionLoading || (!session && !connectionError) || (loading && !response)) return <p className="text-muted-foreground">Ladataan…</p>;
  if (connectionError || error) return <p role="alert">Yhteys OSSIin ei toimi. Yritä hetken päästä uudelleen.</p>;
  if (!response?.success || !response.internship) {
    return <div className="space-y-3">{back}<p>Harjoittelujaksoa ei löytynyt.</p></div>;
  }

  const internship: SupervisorInternshipSummary & { entries: DiaryWorkday[] } = response.internship;
  const ownComment = (comment: DiaryComment) => comment.author?.id === session?.id;

  const unreviewed = internship.entries.filter(workday => !workday.reviewStatus);

  /** Approves (or undoes with null) a decision; a rejection goes through its form. */
  const review = async (workday: DiaryWorkday, status: 'APPROVED' | 'REJECTED' | null, comment?: string) => {
    setReviewing(true);
    setReviewError(null);
    setNotice(null);
    try {
      const result = (await reviewWorkday({ variables: { internshipId: internship.id, entryId: workday.id, status, comment } })).data?.reviewWorkday;
      if (!succeeded(result)) setReviewError(result?.message ?? 'Hyväksynnän tallennus epäonnistui.');
      return !!result?.success;
    } catch {
      setReviewError('Hyväksynnän tallennus epäonnistui.');
      return false;
    } finally {
      setReviewing(false);
    }
  };

  const approveAll = async () => {
    const confirmed = await confirm({
      title: 'Hyväksy kaikki työpäivät',
      description: `Hyväksytäänkö ${unreviewed.length} ${unreviewed.length === 1 ? 'työpäivä' : 'työpäivää'} sellaisena kuin opiskelija on ne kirjannut? Hylätyt työpäivät pysyvät hylättyinä.`,
      confirmText: 'Hyväksy kaikki',
    });
    if (!confirmed) return;
    setReviewing(true);
    setReviewError(null);
    setNotice(null);
    try {
      const result = (await approveWorkdays({ variables: { internshipId: internship.id, entryIds: unreviewed.map(workday => workday.id) } })).data?.approveWorkdays;
      if (succeeded(result)) setNotice(`Hyväksytty ${result?.approved ?? 0} ${result?.approved === 1 ? 'työpäivä' : 'työpäivää'}.`);
      else setReviewError(result?.message ?? 'Hyväksyntä epäonnistui.');
    } catch {
      setReviewError('Hyväksyntä epäonnistui.');
    } finally {
      setReviewing(false);
    }
  };

  const removeComment = async (comment: DiaryComment) => {
    const confirmed = await confirm({ title: 'Poista kommentti', description: 'Poistetaanko kommenttisi?', confirmText: 'Poista' });
    if (!confirmed) return;
    try {
      succeeded((await deleteComment({ variables: { id: comment.id } })).data?.deleteDiaryComment);
    } catch {
      // The comment stays; the list shows it.
    }
  };

  return (
    <div className="space-y-4">
      {back}
      <Card>
        <CardHeader>
          <CardTitle>
            Työpäiväkirja: {internship.student ? `${internship.student.firstName} ${internship.student.lastName}` : 'Opiskelija'}
          </CardTitle>
          <CardDescription>
            {[internshipPeriod(internship), internship.workplace?.name, internship.qualificationUnit?.name].filter(Boolean).join(' · ')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {internship.info && <RichText text={internship.info} />}
          {internship.teacher && (
            <p>
              Opettaja: {internship.teacher.firstName} {internship.teacher.lastName}
              {internship.teacher.email && <> (<a className="underline" href={`mailto:${internship.teacher.email}`}>{internship.teacher.email}</a>)</>}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DiarySummary workdays={internship.entries} />
            {unreviewed.length > 0 && (
              <Button onClick={approveAll} disabled={reviewing}>
                <CheckCheck />
                Hyväksy kaikki ({unreviewed.length})
              </Button>
            )}
          </div>
          {reviewError && <p role="alert" className="text-destructive">{reviewError}</p>}
          {notice && <p role="status">{notice}</p>}
        </CardContent>
      </Card>

      <DiaryWorkdays
        workdays={internship.entries}
        emptyText="Opiskelija ei ole vielä kirjannut työpäiviä."
        commentActions={comment => ownComment(comment) && editingComment !== comment.id && (
          <span className="flex">
            <Button variant="ghost" size="icon-sm" aria-label="Muokkaa kommenttia" onClick={() => { setEditingComment(comment.id); setForm(null); }}>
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
                const ok = succeeded((await updateComment({ variables: { id: comment.id, content } })).data?.updateDiaryComment);
                if (ok) setEditingComment(null);
                return ok;
              } catch {
                return false;
              }
            }}
          />
        ) : null}
        workdayFooter={workday => form?.workdayId === workday.id ? (
          form.kind === 'reject' ? (
            <CommentForm
              label="Hylkäyksen syy"
              saveLabel="Hylkää työpäivä"
              emptyError="Kerro, miksi työpäivä hylätään."
              onCancel={() => setForm(null)}
              onSave={async content => {
                const ok = await review(workday, 'REJECTED', content);
                if (ok) setForm(null);
                return ok;
              }}
            />
          ) : (
            <CommentForm
              saveLabel="Lähetä kommentti"
              onCancel={() => setForm(null)}
              onSave={async content => {
                try {
                  const ok = succeeded((await createComment({ variables: { internshipId: internship.id, entryId: workday.id, content } })).data?.createDiaryComment);
                  if (ok) setForm(null);
                  return ok;
                } catch {
                  return false;
                }
              }}
            />
          )
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {workday.reviewStatus !== 'APPROVED' && (
              <Button variant="outline" size="sm" disabled={reviewing} onClick={() => review(workday, 'APPROVED')}>
                <CircleCheck />
                Hyväksy
              </Button>
            )}
            {workday.reviewStatus !== 'REJECTED' && (
              <Button variant="outline" size="sm" disabled={reviewing} onClick={() => { setForm({ workdayId: workday.id, kind: 'reject' }); setEditingComment(null); }}>
                <CircleX />
                Hylkää
              </Button>
            )}
            {workday.reviewStatus && (
              <Button variant="ghost" size="sm" disabled={reviewing} onClick={() => review(workday, null)}>
                <Undo2 />
                {workday.reviewStatus === 'APPROVED' ? 'Peru hyväksyntä' : 'Peru hylkäys'}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => { setForm({ workdayId: workday.id, kind: 'comment' }); setEditingComment(null); }}>
              <MessageSquarePlus />
              Kommentoi
            </Button>
          </div>
        )}
      />
      <ConfirmDialog />
    </div>
  );
}
