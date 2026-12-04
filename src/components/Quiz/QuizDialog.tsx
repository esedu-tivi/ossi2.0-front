// A student answers a quick test (issue #77). The answers are checked at once: the result
// tells which questions were right, not the right answers, and a pass accepts the project.
// Below a failed attempt the student can try again.

import { useEffect, useState } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client';
import { CheckCircle2, ListChecks, RotateCcw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAlerts } from '@/context/use-alerts';
import { GET_QUIZ, GET_QUIZ_ATTEMPTS, SUBMIT_QUIZ_ATTEMPT } from '@/graphql/Quiz';
import { GET_STUDENT_PROJECTS } from '@/graphql/GetStudentProjects';
import { cn } from '@/lib/utils';

interface Question { id: string; text: string; multiple: boolean; options: { id: string; text: string }[] }
export interface QuizAttemptResult {
  id: string;
  score: number;
  correctCount: number;
  questionCount: number;
  passed: boolean;
  createdAt: string;
  answers: { questionId: string; question: string; chosen: string[]; correct: boolean }[];
}

type Answers = Record<string, string[]>;

export default function QuizDialog({ open, onClose, project }: { open: boolean; onClose: () => void; project: { id: number | string; name: string } | null }) {
  const projectId = project ? String(project.id) : '';
  const client = useApolloClient();
  const { addAlert } = useAlerts();
  const { data, loading } = useQuery<{ quiz: { passPercent: number; questions: Question[] | null } | null }>(GET_QUIZ, {
    variables: { projectId }, skip: !open || !projectId, fetchPolicy: 'network-only',
  });
  const { data: attemptsData } = useQuery<{ quizAttempts: { attempts: QuizAttemptResult[] | null } | null }>(GET_QUIZ_ATTEMPTS, {
    variables: { projectId }, skip: !open || !projectId, fetchPolicy: 'network-only',
  });
  const [submit, { loading: sending }] = useMutation(SUBMIT_QUIZ_ATTEMPT);
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAnswers({});
    setResult(null);
    setError(null);
  }, [open, projectId]);

  const questions = data?.quiz?.questions ?? [];
  const passPercent = data?.quiz?.passPercent ?? 80;
  const attempts = attemptsData?.quizAttempts?.attempts ?? [];
  const passedBefore = attempts.find(a => a.passed);
  const shown = result ?? (passedBefore && !result ? passedBefore : null);
  const unanswered = questions.filter(q => !(answers[q.id]?.length)).length;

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
        variables: { projectId, answers: questions.map(q => ({ questionId: q.id, optionIds: answers[q.id] ?? [] })) },
        refetchQueries: [GET_QUIZ_ATTEMPTS],
      });
      const response = sent?.submitQuizAttempt;
      if (!response?.success || !response.attempt) return setError(response?.message ?? 'Vastausten lähetys epäonnistui.');
      setResult(response.attempt);
      if (response.attempt.passed) {
        addAlert(`Pikatesti ${project?.name} hyväksytty!`, 'success');
        await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const retry = () => {
    setAnswers({});
    setResult(null);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !sending) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ListChecks className="size-5" /> {project?.name}</DialogTitle>
          <DialogDescription>
            Pikatesti: vastaa kysymyksiin. Hyväksyntään tarvitaan {passPercent} % oikein. Voit yrittää uudelleen.
          </DialogDescription>
        </DialogHeader>

        {loading && <p className="text-sm text-muted-foreground">Ladataan kysymyksiä...</p>}
        {!loading && questions.length === 0 && <p className="text-sm text-muted-foreground">Pikatestissä ei ole vielä kysymyksiä.</p>}

        {shown ? (
          <QuizResult result={shown} passPercent={passPercent} />
        ) : (
          <ol className="space-y-4">
            {questions.map((question, index) => (
              <li key={question.id} className="space-y-2">
                <p className="font-medium">
                  {index + 1}. {question.text}
                  {question.multiple && <span className="ml-2 text-xs font-normal text-muted-foreground">Valitse kaikki oikeat</span>}
                </p>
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
              </li>
            ))}
          </ol>
        )}

        <DialogFooter className="items-center gap-2">
          {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
          {!shown && attempts.length > 0 && <p className="mr-auto text-xs text-muted-foreground">Aiempia yrityksiä: {attempts.length}</p>}
          <Button variant="outline" onClick={onClose} disabled={sending}>Sulje</Button>
          {shown && !shown.passed && <Button onClick={retry}><RotateCcw className="size-4" /> Yritä uudelleen</Button>}
          {!shown && questions.length > 0 && <Button onClick={send} disabled={sending}>{sending ? 'Tarkistetaan...' : 'Lähetä vastaukset'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuizResult({ result, passPercent }: { result: QuizAttemptResult; passPercent?: number }) {
  return (
    <div className="space-y-3">
      <div className={cn('rounded-md border p-3', result.passed ? 'border-green-300 bg-green-50 text-green-950' : 'border-amber-300 bg-amber-50 text-amber-950')}>
        <p className="font-semibold">
          {result.passed ? 'Hyväksytty!' : 'Ei vielä hyväksytty'} · {result.score} % ({result.correctCount}/{result.questionCount} oikein)
        </p>
        {!result.passed && passPercent !== undefined && (
          <p className="text-sm">Hyväksyntään tarvitaan {passPercent} %. Katso, mihin vastasit väärin, ja yritä uudelleen.</p>
        )}
      </div>
      <ol className="space-y-2">
        {result.answers.map((answer, index) => (
          <li key={answer.questionId} className="flex items-start gap-2 text-sm">
            {answer.correct
              ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" aria-label="Oikein" />
              : <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-label="Väärin" />}
            <span>
              <span className="font-medium">{index + 1}. {answer.question}</span>
              <span className="block text-muted-foreground">Vastasit: {answer.chosen.length ? answer.chosen.join(', ') : '–'}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
