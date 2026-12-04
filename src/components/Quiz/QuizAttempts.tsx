// A student's attempts at a quick test for the teacher (issue #77): how many, the best score,
// and each attempt's answers, opened from the project's row.
import { useQuery } from '@apollo/client';
import { GET_QUIZ_ATTEMPTS } from '@/graphql/Quiz';
import { QuizResult, type QuizAttemptResult } from './QuizDialog';

const when = (value: string) => new Date(value).toLocaleString('fi-FI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function QuizAttempts({ projectId, studentId }: { projectId: string | number; studentId: string | number }) {
  const { data, loading } = useQuery<{ quizAttempts: { attempts: QuizAttemptResult[] | null } | null }>(GET_QUIZ_ATTEMPTS, {
    variables: { projectId: String(projectId), studentId: String(studentId) }, fetchPolicy: 'cache-and-network',
  });
  if (loading && !data) return <p className="text-sm text-muted-foreground">Haetaan yrityksiä...</p>;
  const attempts = data?.quizAttempts?.attempts ?? [];
  if (attempts.length === 0) return <p className="text-sm text-muted-foreground">Ei vielä yrityksiä.</p>;

  return (
    <ol className="space-y-2">
      {attempts.map((attempt, i) => (
        <li key={attempt.id}>
          <details className="rounded-md border px-3 py-2">
            <summary className="cursor-pointer text-sm">
              Yritys {attempts.length - i} · {when(attempt.createdAt)} · <strong>{attempt.score} %</strong> {attempt.passed ? '· hyväksytty' : ''}
            </summary>
            <div className="mt-2"><QuizResult result={attempt} /></div>
          </details>
        </li>
      ))}
    </ol>
  );
}

