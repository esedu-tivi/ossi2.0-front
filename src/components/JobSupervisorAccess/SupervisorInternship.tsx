// A job supervisor reads a student's internship diary (työpäiväkirja) and comments on the
// workdays. They can change and remove their own comments.
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import PlateEditor from '@/components/common/plate-editor';
import RichText from '@/components/common/RichText';
import DiaryWorkdays, { DiarySummary } from '@/components/InternshipDiary/DiaryWorkdays';
import type { DiaryComment, DiaryWorkday } from '@/components/InternshipDiary/diary-types';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { hasRichTextContent } from '@/lib/rich-text';
import { CREATE_DIARY_COMMENT, DELETE_DIARY_COMMENT, SUPERVISOR_INTERNSHIP, UPDATE_DIARY_COMMENT } from '@/graphql/InternshipDiary';
import { SUPERVISOR_HOME } from './supervisor-paths';
import { SESSION_ENDED, useSupervisorSession } from './useSupervisorSession';
import { internshipPeriod, type SupervisorInternshipSummary } from './supervisor-internship';

type Result = { status: number; success: boolean; message: string | null } | null | undefined;

interface CommentFormProps {
  initial?: string;
  saveLabel: string;
  onSave: (content: string) => Promise<boolean>;
  onCancel: () => void;
}

/** A comment written with the editor; saved only with some text. */
function CommentForm({ initial = '', saveLabel, onSave, onCancel }: CommentFormProps) {
  const [content, setContent] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!hasRichTextContent(content)) return setError('Kirjoita kommentti.');
    setSaving(true);
    setError(null);
    const ok = await onSave(content);
    setSaving(false);
    if (!ok) setError('Kommentin tallennus epäonnistui.');
  };

  return (
    <div className="mt-3 space-y-2">
      <PlateEditor label="Kommentti" height={110} value={content} onChange={setContent} />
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

  const [commentingOn, setCommentingOn] = useState<string | null>(null);
  const [editingComment, setEditingComment] = useState<string | null>(null);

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
          <DiarySummary workdays={internship.entries} />
        </CardContent>
      </Card>

      <DiaryWorkdays
        workdays={internship.entries}
        emptyText="Opiskelija ei ole vielä kirjannut työpäiviä."
        commentActions={comment => ownComment(comment) && editingComment !== comment.id && (
          <span className="flex">
            <Button variant="ghost" size="icon-sm" aria-label="Muokkaa kommenttia" onClick={() => { setEditingComment(comment.id); setCommentingOn(null); }}>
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
        workdayFooter={workday => commentingOn === workday.id ? (
          <CommentForm
            saveLabel="Lähetä kommentti"
            onCancel={() => setCommentingOn(null)}
            onSave={async content => {
              try {
                const ok = succeeded((await createComment({ variables: { internshipId: internship.id, entryId: workday.id, content } })).data?.createDiaryComment);
                if (ok) setCommentingOn(null);
                return ok;
              } catch {
                return false;
              }
            }}
          />
        ) : (
          <Button variant="outline" size="sm" className="mt-3" onClick={() => { setCommentingOn(workday.id); setEditingComment(null); }}>
            <MessageSquarePlus />
            Kommentoi
          </Button>
        )}
      />
      <ConfirmDialog />
    </div>
  );
}
