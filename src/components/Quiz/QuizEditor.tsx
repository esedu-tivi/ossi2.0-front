// The questions of a quick test (issue #77) or a test (#78): multiple choice questions with one
// or more right answers, in a test also open questions a teacher reviews, and the pass limit.
// Saved on their own, apart from the project's other fields.

import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { ArrowDown, ArrowUp, ListChecks, MessageSquareText, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAlerts } from '@/context/use-alerts';
import { GET_QUIZ, SAVE_QUIZ } from '@/graphql/Quiz';
import { draftError, emptyQuestion, newKey, toDraft, toInput, type DraftQuestion } from './quiz-draft';

interface QuizData {
  quiz: { passPercent: number | null; questions: { type: 'CHOICE' | 'OPEN' | null; text: string; options: { text: string; isCorrect: boolean | null }[] }[] | null } | null;
}

/** allowOpen: a test also has open questions. */
export default function QuizEditor({ projectId, allowOpen = false }: { projectId: string; allowOpen?: boolean }) {
  const { addAlert } = useAlerts();
  const { data, loading } = useQuery<QuizData>(GET_QUIZ, { variables: { projectId }, fetchPolicy: 'network-only' });
  const [saveQuiz, { loading: saving }] = useMutation(SAVE_QUIZ);
  const [questions, setQuestions] = useState<DraftQuestion[]>([]);
  const [passPercent, setPassPercent] = useState(80);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded || !data?.quiz) return;
    const saved = toDraft(data.quiz.questions ?? []);
    setQuestions(saved.length ? saved : [emptyQuestion()]);
    setPassPercent(data.quiz.passPercent ?? 80);
    setLoaded(true);
  }, [data, loaded]);

  const update = (key: string, change: (q: DraftQuestion) => DraftQuestion) => {
    setError(null);
    setQuestions(prev => prev.map(q => (q.key === key ? change(q) : q)));
  };
  const move = (index: number, by: number) => setQuestions(prev => {
    const nextList = [...prev];
    const [item] = nextList.splice(index, 1);
    nextList.splice(index + by, 0, item);
    return nextList;
  });

  const save = async () => {
    const problem = draftError(questions, passPercent);
    if (problem) return setError(problem);
    try {
      const { data: result } = await saveQuiz({ variables: { projectId, passPercent, questions: toInput(questions) } });
      const response = result?.saveQuiz;
      if (!response?.success) return setError(response?.message ?? 'Tallennus epäonnistui.');
      addAlert(`${allowOpen ? 'Testin' : 'Pikatestin'} kysymykset tallennettu (${response.questionCount}).`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading && !loaded) return <p className="text-sm text-muted-foreground">Ladataan kysymyksiä...</p>;

  return (
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="border-b bg-muted py-4">
        <CardTitle className="flex items-center gap-2 text-base"><ListChecks className="size-5" /> {allowOpen ? 'Testin kysymykset' : 'Pikatestin kysymykset'}</CardTitle>
        <p className="text-sm text-muted-foreground">
          Merkitse oikeat vastaukset. Jos oikeita on useampi, opiskelijan pitää valita ne kaikki.
          {allowOpen && ' Avoimiin kysymyksiin opiskelija kirjoittaa vastauksen, jonka arvioit tarkistusnäkymässä. Hyväksymisraja koskee monivalintoja.'}
          {' '}Kysymykset tallennetaan omalla painikkeellaan.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="pass-percent">Hyväksymisraja</Label>
          <Input
            id="pass-percent"
            type="number"
            min={1}
            max={100}
            value={passPercent}
            onChange={e => { setPassPercent(Number(e.target.value)); setError(null); }}
            className="w-20"
          />
          <span className="text-sm text-muted-foreground">% oikein</span>
        </div>

        <ol className="space-y-3">
          {questions.map((question, index) => (
            <li key={question.key} className="space-y-2 rounded-md border p-3">
              <div className="flex items-start gap-2">
                <span className="mt-2 text-sm font-semibold tabular-nums">{index + 1}.</span>
                {question.type === 'OPEN' && <MessageSquareText className="mt-2.5 size-4 shrink-0 text-muted-foreground" aria-label="Avoin kysymys" />}
                <Textarea
                  value={question.text}
                  onChange={e => update(question.key, q => ({ ...q, text: e.target.value }))}
                  placeholder={question.type === 'OPEN' ? 'Avoin kysymys, esim. Kerro omin sanoin…' : 'Kysymys'}
                  aria-label={`Kysymys ${index + 1}`}
                  rows={2}
                  className="flex-1"
                />
                <div className="flex flex-col">
                  <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Siirrä kysymys ${index + 1} ylös`}><ArrowUp className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon-sm" disabled={index === questions.length - 1} onClick={() => move(index, 1)} aria-label={`Siirrä kysymys ${index + 1} alas`}><ArrowDown className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setQuestions(prev => prev.filter(q => q.key !== question.key))} aria-label={`Poista kysymys ${index + 1}`}><Trash2 className="size-4" /></Button>
                </div>
              </div>
              {question.type === 'OPEN' ? (
                <p className="pl-6 text-xs text-muted-foreground">Avoin kysymys: opiskelija kirjoittaa vastauksen, ja opettaja arvioi sen.</p>
              ) : (<>
              <ul className="space-y-1.5 pl-6">
                {question.options.map((option, i) => (
                  <li key={option.key} className="flex items-center gap-2">
                    <Checkbox
                      checked={option.isCorrect}
                      onCheckedChange={checked => update(question.key, q => ({ ...q, options: q.options.map(o => (o.key === option.key ? { ...o, isCorrect: checked === true } : o)) }))}
                      aria-label={`Kysymys ${index + 1}: vaihtoehto ${i + 1} on oikea vastaus`}
                      title="Oikea vastaus"
                    />
                    <Input
                      value={option.text}
                      onChange={e => update(question.key, q => ({ ...q, options: q.options.map(o => (o.key === option.key ? { ...o, text: e.target.value } : o)) }))}
                      placeholder={`Vaihtoehto ${i + 1}`}
                      aria-label={`Kysymys ${index + 1}, vaihtoehto ${i + 1}`}
                      className="h-8"
                    />
                    <Button type="button" variant="ghost" size="icon-sm" disabled={question.options.length <= 2}
                      onClick={() => update(question.key, q => ({ ...q, options: q.options.filter(o => o.key !== option.key) }))}
                      aria-label={`Kysymys ${index + 1}: poista vaihtoehto ${i + 1}`}><X className="size-4" /></Button>
                  </li>
                ))}
              </ul>
              <Button type="button" variant="ghost" size="sm" className="ml-6" aria-label={`Lisää vaihtoehto kysymykseen ${index + 1}`}
                onClick={() => update(question.key, q => ({ ...q, options: [...q.options, { key: newKey(), text: '', isCorrect: false }] }))}>
                <Plus className="size-4" /> Vaihtoehto
              </Button>
              </>)}
            </li>
          ))}
        </ol>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setQuestions(prev => [...prev, emptyQuestion()])}>
              <Plus className="size-4" /> Lisää kysymys
            </Button>
            {allowOpen && (
              <Button type="button" variant="outline" onClick={() => setQuestions(prev => [...prev, emptyQuestion('OPEN')])}>
                <MessageSquareText className="size-4" /> Lisää avoin kysymys
              </Button>
            )}
          </div>
          <Button type="button" onClick={save} disabled={saving}>{saving ? 'Tallennetaan...' : 'Tallenna kysymykset'}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
