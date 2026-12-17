// Ylläpito > Palautteet: the feedback and bug reports of all users. The admin reads one and makes a
// GitHub issue of it (IssueDialog), or marks it handled; the sender is told either way.
import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { CheckCircle2, ExternalLink, Github, MessageSquareText, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAlerts } from '@/context/use-alerts';
import { CLOSE_FEEDBACK, CREATE_FEEDBACK_ISSUE, GET_FEEDBACK, REOPEN_FEEDBACK } from '@/graphql/Feedback';
import IssueDialog from './IssueDialog';
import { formatDate, KIND_LABELS, STATUS_LABELS, type Feedback, type FeedbackStatus } from './types';

interface FeedbackData {
  feedback: { success: boolean; message: string | null; repo: string | null; githubConfigured: boolean | null; feedback: Feedback[] | null };
}
type Result<K extends string> = Record<K, { success: boolean; message: string | null }>;

const FILTERS: { value: string; label: string; match: (status: FeedbackStatus) => boolean }[] = [
  { value: 'new', label: 'Uudet', match: s => s === 'NEW' },
  { value: 'handled', label: 'Käsitellyt', match: s => s !== 'NEW' },
  { value: 'all', label: 'Kaikki', match: () => true },
];

export default function FeedbackPage() {
  const { addAlert } = useAlerts();
  const [filter, setFilter] = useState('new');
  const [issueFor, setIssueFor] = useState<Feedback | null>(null);
  const { data, loading, error } = useQuery<FeedbackData>(GET_FEEDBACK, { fetchPolicy: 'cache-and-network' });
  const refetchQueries = [{ query: GET_FEEDBACK }];
  const [createIssue, { loading: creating }] = useMutation<Result<'createFeedbackIssue'>>(CREATE_FEEDBACK_ISSUE, { refetchQueries });
  const [close, { loading: closing }] = useMutation<Result<'closeFeedback'>>(CLOSE_FEEDBACK, { refetchQueries });
  const [reopen] = useMutation<Result<'reopenFeedback'>>(REOPEN_FEEDBACK, { refetchQueries });

  const all = data?.feedback.feedback ?? [];
  const repo = data?.feedback.repo ?? 'esedu-tivi/ossi2.0-front';
  const githubConfigured = Boolean(data?.feedback.githubConfigured);
  const current = FILTERS.find(f => f.value === filter) ?? FILTERS[0];
  const shown = all.filter(f => current.match(f.status));
  const count = (value: string) => all.filter(f => FILTERS.find(x => x.value === value)!.match(f.status)).length;

  const report = (result: { success: boolean; message: string | null } | undefined, done: string) => {
    addAlert(result?.success ? done : result?.message ?? 'Toiminto epäonnistui.', result?.success ? 'success' : 'error');
    return Boolean(result?.success);
  };

  const onCreate = async (title: string, body: string) => {
    if (!issueFor) return;
    const result = (await createIssue({ variables: { id: issueFor.id, title, body } }).catch(() => null))?.data?.createFeedbackIssue;
    if (report(result, 'Issue luotu GitHubiin.')) setIssueFor(null);
  };
  const onRecord = async (issueUrl: string) => {
    if (!issueFor) return;
    const result = (await close({ variables: { id: issueFor.id, issueUrl } }).catch(() => null))?.data?.closeFeedback;
    if (report(result, 'Issuen osoite tallennettu.')) setIssueFor(null);
  };
  const onClose = async (feedback: Feedback) => {
    report((await close({ variables: { id: feedback.id } }).catch(() => null))?.data?.closeFeedback, 'Merkitty käsitellyksi.');
  };
  const onReopen = async (feedback: Feedback) => {
    report((await reopen({ variables: { id: feedback.id } }).catch(() => null))?.data?.reopenFeedback, 'Palaute palautettu uudeksi.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><MessageSquareText className="size-6" /> Palautteet</h1>
        <p className="text-sm text-muted-foreground">
          Käyttäjien palautteet ja bugiraportit. Repo {repo} on julkinen, joten palaute näkyy vain täällä, kunnes teet siitä
          issuen. Issueen ei tule lähettäjän nimeä, ja voit muokata tekstiä ennen sen luomista. Lähettäjä saa ilmoituksen, kun
          palaute on käsitelty.
        </p>
      </div>

      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          {FILTERS.map(f => <TabsTrigger key={f.value} value={f.value}>{f.label} ({count(f.value)})</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {error && <p className="text-destructive">Haku epäonnistui: {error.message}</p>}
      {data && !data.feedback.success && <p className="text-destructive">{data.feedback.message}</p>}
      {!loading && data?.feedback.success && shown.length === 0 && <p className="text-sm text-muted-foreground">Ei palautteita.</p>}

      {shown.map(f => (
        <Card key={f.id}>
          <CardHeader className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={f.kind === 'BUG' ? 'destructive' : 'outline'}>{KIND_LABELS[f.kind]}</Badge>
              <Badge variant={f.status === 'NEW' ? 'default' : 'secondary'}>{STATUS_LABELS[f.status]}</Badge>
              <span className="text-xs text-muted-foreground">#{f.id} · {formatDate(f.createdAt)}</span>
            </div>
            <CardTitle className="text-lg">{f.title}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {f.sender ? `${f.sender.firstName} ${f.sender.lastName} (${f.sender.scope === 'STUDENT' ? 'opiskelija' : 'henkilökunta'})` : 'Poistettu käyttäjä'}
              {f.pagePath && <> · sivu <code className="text-xs">{f.pagePath}</code></>}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="whitespace-pre-wrap break-words text-sm">{f.description}</p>
            {f.userAgent && <p className="break-all text-xs text-muted-foreground">Selain: {f.userAgent}</p>}
            {f.status !== 'NEW' && (
              <p className="text-sm text-muted-foreground">
                {f.issueUrl ? (
                  <a href={f.issueUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                    Issue #{f.issueNumber} <ExternalLink className="size-3" />
                  </a>
                ) : 'Käsitelty ilman issueta'}
                {f.handledBy && ` · ${f.handledBy.firstName} ${f.handledBy.lastName}`}
                {f.handledAt && `, ${formatDate(f.handledAt)}`}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {f.status === 'NEW' ? (
                <>
                  <Button size="sm" onClick={() => setIssueFor(f)}><Github className="size-4" /> Luo GitHub-issue</Button>
                  <Button size="sm" variant="outline" disabled={closing} onClick={() => onClose(f)}><CheckCircle2 className="size-4" /> Merkitse käsitellyksi</Button>
                </>
              ) : (
                <Button size="sm" variant="outline" onClick={() => onReopen(f)}><RotateCcw className="size-4" /> Palauta uudeksi</Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      <IssueDialog
        feedback={issueFor}
        repo={repo}
        githubConfigured={githubConfigured}
        busy={creating || closing}
        onClose={() => setIssueFor(null)}
        onCreate={onCreate}
        onRecord={onRecord}
      />
    </div>
  );
}
