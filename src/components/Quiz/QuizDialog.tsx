// A student answers a quick test (#77) or a test (#78). Multiple choice answers are checked at
// once: the result tells which questions were right, not the right answers. A quick test is
// accepted by a pass; a test with open questions goes to a teacher, who accepts it or returns it
// for corrections with feedback, after which the student answers again.

import { useEffect, useState } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client';
import { CheckCircle2, Clock, ListChecks, MessageSquareText, RotateCcw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import RichText from '@/components/common/RichText';
import { useAlerts } from '@/context/use-alerts';
import { GET_QUIZ, GET_QUIZ_ATTEMPTS, SUBMIT_QUIZ_ATTEMPT } from '@/graphql/Quiz';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import { hasRichTextContent } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import { ProjectStatus, type ProjectType } from '@/types';
import { useLogView } from '@/hooks/useLogView';

interface Question { id: string; type?: 'CHOICE' | 'OPEN' | null; text: string; multiple: boolean; options: { id: string; text: string }[] }
export interface QuizAttemptResult {
  id: string;
  score: number;
  correctCount: number;
  questionCount: number;
  passed: boolean;
  createdAt: string;
  answers: { questionId: string; question: string; chosen: string[]; correct: boolean | null; open?: boolean | null; text?: string | null }[];
}

export interface QuizProject {
  id: number | string;
  name: string;
  type?: ProjectType | null;
  /** The student's project's status and the teacher's feedback, for a test reviewed by a teacher. */
  status?: ProjectStatus | null;
  teacherComment?: string | null;
}

export default function QuizDialog({ open, onClose, project }: { open: boolean; onClose: () => void; project: QuizProject | null }) {
  const projectId = project ? String(project.id) : '';
  const isTest = project?.type === 'TEST';
  const label = isTest ? 'Testi' : 'Pikatesti';
  const client = useApolloClient();
  const { addAlert } = useAlerts();
  const { data, loading } = useQuery<{ quiz: { passPercent: number; questions: Question[] | null } | null }>(GET_QUIZ, {
    variables: { projectId }, skip: !open || !projectId, fetchPolicy: 'network-only',
  });
  const { data: attemptsData } = useQuery<{ quizAttempts: { attempts: QuizAttemptResult[] | null } | null }>(GET_QUIZ_ATTEMPTS, {
    variables: { projectId }, skip: !open || !projectId, fetchPolicy: 'network-only',
  });
  const [submit, { loading: sending }] = useMutation(SUBMIT_QUIZ_ATTEMPT);
  // Opening the questions is logged as a view of the project (#87).
  useLogView(open && projectId ? { action: 'PROJECT_VIEW', projectId } : null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [awaitingReview, setAwaitingReview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAnswers({});
    setTexts({});
    setResult(null);
    setAwaitingReview(false);
    setError(null);
  }, [open, projectId]);

  const questions = data?.quiz?.questions ?? [];
  const passPercent = data?.quiz?.passPercent ?? 80;
  const attempts = attemptsData?.quizAttempts?.attempts ?? [];
  const status = project?.status;
  // A returned test waits for the teacher; an accepted one shows its pass.
  const waiting = awaitingReview || (!result && status === ProjectStatus.Returned);
  const accepted = status === ProjectStatus.Accepted ? attempts.find(a => a.passed) ?? attempts[0] : undefined;
  const shown = result ?? (waiting ? attempts[0] ?? null : accepted ?? null);
  const unanswered = questions.filter(q => (q.type === 'OPEN' ? !(texts[q.id] ?? '').trim() : !(answers[q.id]?.length))).length;

  const choose = (question: Question, optionId: string, checked: boolean) => {
    setError(null);
    setAnswers(prev => {
      const current = prev[question.id] ?? [];
      const next = question.multiple
        ? (checked ? [...current, optionId] : current.filter(id => id !== optionId))
        : [optionId];
      return { ...prev, [question.id]: next };
    });
  };

  const send = async () => {
    if (unanswered > 0) return setError(`Vastaa kaikkiin kysymyksiin (${unanswered} vastaamatta).`);
    try {
      const { data: sent } = await submit({
        variables: {
          projectId,
          answers: questions.map(q => (q.type === 'OPEN'
            ? { questionId: q.id, text: (texts[q.id] ?? '').trim() }
            : { questionId: q.id, optionIds: answers[q.id] ?? [] })),
        },
        refetchQueries: [GET_QUIZ_ATTEMPTS],
      });
      const response = sent?.submitQuizAttempt;
      if (!response?.success || !response.attempt) return setError(response?.message ?? 'Vastausten lähetys epäonnistui.');
      setResult(response.attempt);
      setAwaitingReview(Boolean(response.awaitingReview));
      if (response.awaitingReview) {
        addAlert(`${label} ${project?.name} lähetetty opettajalle arvioitavaksi.`, 'success');
        await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
      } else if (response.attempt.passed) {
        addAlert(`${label} ${project?.name} hyväksytty!`, 'success');
        await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const retry = () => {
    setAnswers({});
    setTexts({});
    setResult(null);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !sending) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ListChecks className="size-5" /> {project?.name}</DialogTitle>
          <DialogDescription>
            {label}: vastaa kysymyksiin. Monivalinnoista tarvitaan {passPercent} % oikein.
            {isTest ? ' Avoimet vastaukset arvioi opettaja.' : ' Voit yrittää uudelleen.'}
          </DialogDescription>
        </DialogHeader>

        {status === ProjectStatus.Rejected && !result && (
          <div role="status" className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="font-semibold">Opettaja palautti testin korjattavaksi. Vastaa uudelleen.</p>
            {hasRichTextContent(project?.teacherComment) && <RichText text={project?.teacherComment} />}
          </div>
        )}
        {waiting && (
          <div role="status" className="flex items-start gap-2 rounded-md border border-blue-300 bg-blue-50 p-3 text-sm text-blue-950">
            <Clock className="mt-0.5 size-4 shrink-0" />
            <p><strong>Odottaa opettajan arviota.</strong> Monivalinnat on tarkistettu; opettaja arvioi avoimet vastaukset ja hyväksyy testin tai palauttaa sen korjattavaksi.</p>
          </div>
        )}

        {loading && !shown && <p className="text-sm text-muted-foreground">Ladataan kysymyksiä...</p>}
        {!loading && !shown && questions.length === 0 && <p className="text-sm text-muted-foreground">{label}ssä ei ole vielä kysymyksiä.</p>}

        {shown ? (
          <QuizResult result={shown} passPercent={waiting ? undefined : passPercent} />
        ) : (
          <ol className="space-y-4">
            {questions.map((question, index) => (
              <li key={question.id} className="space-y-2">
                <p className="font-medium">
                  {index + 1}. {question.text}
                  {question.multiple && <span className="ml-2 text-xs font-normal text-muted-foreground">Valitse kaikki oikeat</span>}
                </p>
                {question.type === 'OPEN' ? (
                  <Textarea
                    value={texts[question.id] ?? ''}
                    onChange={e => { setError(null); setTexts(prev => ({ ...prev, [question.id]: e.target.value })); }}
                    aria-label={`Vastaus: ${question.text}`}
                    placeholder="Kirjoita vastauksesi"
                    rows={4}
                  />
                ) : (
                  <div className="space-y-1" role={question.multiple ? 'group' : 'radiogroup'} aria-label={question.text}>
                    {question.options.map(option => {
                      const selected = (answers[question.id] ?? []).includes(option.id);
                      const id = `q${question.id}-o${option.id}`;
                      return (
                        <label key={option.id} htmlFor={id} className={cn('flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent', selected && 'border-primary bg-accent')}>
                          {question.multiple ? (
                            <Checkbox id={id} checked={selected} onCheckedChange={checked => choose(question, option.id, checked === true)} />
                          ) : (
                            <input id={id} type="radio" name={`q${question.id}`} checked={selected} onChange={() => choose(question, option.id, true)} className="accent-[var(--primary)]" />
                          )}
                          {option.text}
                        </label>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}

        <DialogFooter className="items-center gap-2">
          {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
          {!shown && attempts.length > 0 && <p className="mr-auto text-xs text-muted-foreground">Aiempia yrityksiä: {attempts.length}</p>}
          <Button variant="outline" onClick={onClose} disabled={sending}>Sulje</Button>
          {shown && !shown.passed && !waiting && <Button onClick={retry}><RotateCcw className="size-4" /> Yritä uudelleen</Button>}
          {!shown && questions.length > 0 && <Button onClick={send} disabled={sending}>{sending ? 'Tarkistetaan...' : 'Lähetä vastaukset'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuizResult({ result, passPercent }: { result: QuizAttemptResult; passPercent?: number }) {
  const openAnswers = result.answers.some(a => a.open);
  return (
    <div className="space-y-3">
      <div className={cn('rounded-md border p-3', result.passed ? 'border-green-300 bg-green-50 text-green-950' : 'border-amber-300 bg-amber-50 text-amber-950')}>
        <p className="font-semibold">
          {result.passed ? (openAnswers ? 'Monivalinnat hyväksytty' : 'Hyväksytty!') : 'Ei vielä hyväksytty'} · {result.score} % ({result.correctCount}/{result.questionCount} oikein)
        </p>
        {!result.passed && passPercent !== undefined && (
          <p className="text-sm">Hyväksyntään tarvitaan {passPercent} %. Katso, mihin vastasit väärin, ja yritä uudelleen.</p>
        )}
      </div>
      <ol className="space-y-2">
        {result.answers.map((answer, index) => (
          <li key={answer.questionId} className="flex items-start gap-2 text-sm">
            {answer.open
              ? <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Avoin vastaus" />
              : answer.correct
                ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-label="Oikein" />
                : <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-label="Väärin" />}
            <span className="min-w-0">
              <span className="font-medium">{index + 1}. {answer.question}</span>
              {answer.open
                ? <span className="block whitespace-pre-line text-muted-foreground">{answer.text || '–'} <em className="not-italic text-xs">(opettaja arvioi)</em></span>
                : <span className="block text-muted-foreground">Vastasit: {answer.chosen.length ? answer.chosen.join(', ') : '–'}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
