// An admin makes a GitHub issue of a feedback: the title and text are editable, and the sender is
// never in them. With GITHUB_FEEDBACK_TOKEN OSSI makes the issue; without it, GitHub's own new
// issue page opens filled in, and the admin records the issue's address here.
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { issueDraft, newIssueUrl, type Feedback } from './types';

interface Props {
  feedback: Feedback | null;
  repo: string;
  githubConfigured: boolean;
  busy: boolean;
  onClose: () => void;
  /** OSSI makes the issue. */
  onCreate: (title: string, body: string) => void;
  /** The address of an issue the admin made in GitHub. */
  onRecord: (issueUrl: string) => void;
}

export default function IssueDialog({ feedback, repo, githubConfigured, busy, onClose, onCreate, onRecord }: Props) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [issueUrl, setIssueUrl] = useState('');

  useEffect(() => {
    if (!feedback) return;
    setTitle(feedback.title);
    setBody(issueDraft(feedback));
    setIssueUrl('');
  }, [feedback]);

  return (
    <Dialog open={feedback !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Luo GitHub-issue</DialogTitle>
          <DialogDescription>
            Issue tulee julkiseen repoon <strong>{repo}</strong>. Lähettäjän nimi ei tule mukaan, mutta tarkista, ettei tekstissä
            ole nimiä, sähköposteja tai muita henkilötietoja.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="issue-title">Otsikko</Label>
            <Input id="issue-title" value={title} maxLength={256} onChange={e => setTitle(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="issue-body">Teksti (Markdown)</Label>
            <Textarea id="issue-body" rows={12} className="font-mono text-sm" value={body} onChange={e => setBody(e.target.value)} />
          </div>
          {!githubConfigured && feedback && (
            <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
              <p>
                OSSIlla ei ole GitHub-tunnusta (GITHUB_FEEDBACK_TOKEN), joten tee issue GitHubissa: avaa valmiiksi täytetty sivu,
                tallenna issue siellä ja liitä sen osoite tähän.
              </p>
              <Button asChild variant="outline" size="sm">
                <a href={newIssueUrl(repo, feedback.kind, title, body)} target="_blank" rel="noopener noreferrer">
                  Avaa GitHubissa <ExternalLink className="size-4" />
                </a>
              </Button>
              <div className="space-y-2 pt-2">
                <Label htmlFor="issue-url">Issuen osoite</Label>
                <Input id="issue-url" value={issueUrl} placeholder={`https://github.com/${repo}/issues/123`} onChange={e => setIssueUrl(e.target.value)} />
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Peruuta</Button>
          {githubConfigured ? (
            <Button disabled={busy || !title.trim()} onClick={() => onCreate(title.trim(), body)}>{busy ? 'Luodaan…' : 'Luo issue'}</Button>
          ) : (
            <Button disabled={busy || !issueUrl.trim()} onClick={() => onRecord(issueUrl.trim())}>Tallenna issuen osoite</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
