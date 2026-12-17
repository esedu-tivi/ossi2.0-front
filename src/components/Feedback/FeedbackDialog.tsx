// Palaute: any user sends feedback or a bug report from the menu (Anna palautetta), and sees what
// came of their earlier ones. The repositories are public: an admin reads the feedback first and
// makes a GitHub issue of it without the sender's name.
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { Bug, ExternalLink, Lightbulb, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useAlerts } from '@/context/use-alerts';
import { cn } from '@/lib/utils';
import { GET_MY_FEEDBACK, SEND_FEEDBACK } from '@/graphql/Feedback';
import { formatDate, KIND_LABELS, STATUS_LABELS, type Feedback, type FeedbackKind } from './types';

const KINDS: { kind: FeedbackKind; icon: React.ReactNode; placeholder: string }[] = [
  { kind: 'BUG', icon: <Bug className="size-4" />, placeholder: 'Mitä teit, mitä odotit tapahtuvan ja mitä tapahtui?' },
  { kind: 'IDEA', icon: <Lightbulb className="size-4" />, placeholder: 'Mitä OSSIssa voisi olla tai toimia toisin, ja miksi?' },
  { kind: 'OTHER', icon: <MessageSquare className="size-4" />, placeholder: 'Kerro vapaasti.' },
];

interface SendResult { sendFeedback: { success: boolean; message: string | null } }
interface MyFeedbackData { myFeedback: { success: boolean; message: string | null; feedback: Feedback[] | null } }

export default function FeedbackDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const location = useLocation();
  const { addAlert } = useAlerts();
  const [kind, setKind] = useState<FeedbackKind>('BUG');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('new');
  const { data } = useQuery<MyFeedbackData>(GET_MY_FEEDBACK, { skip: !open, fetchPolicy: 'cache-and-network' });
  const [send, { loading }] = useMutation<SendResult>(SEND_FEEDBACK, { refetchQueries: [{ query: GET_MY_FEEDBACK }] });
  const mine = data?.myFeedback.feedback ?? [];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (title.trim().length < 3) return setError('Kirjoita palautteelle otsikko.');
    if (!description.trim()) return setError('Kirjoita palautteen kuvaus.');
    setError(null);
    const result = (await send({
      variables: { feedback: { kind, title: title.trim(), description: description.trim(), pagePath: `${location.pathname}${location.search}`, userAgent: navigator.userAgent } },
    }).catch(() => null))?.data?.sendFeedback;
    if (!result?.success) return setError(result?.message ?? 'Lähetys epäonnistui. Yritä uudelleen.');
    addAlert('Kiitos palautteesta!', 'success');
    setTitle('');
    setDescription('');
    setKind('BUG');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Anna palautetta</DialogTitle>
          <DialogDescription>
            Kerro bugista tai kehitysideasta. Ylläpitäjä lukee palautteen ja tekee siitä tarvittaessa kehitystehtävän
            OSSIn julkiseen GitHub-repoon ilman nimeäsi.
          </DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="new">Uusi palaute</TabsTrigger>
            <TabsTrigger value="mine">Lähettämäni{mine.length ? ` (${mine.length})` : ''}</TabsTrigger>
          </TabsList>
          <TabsContent value="new">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Tyyppi</legend>
                <div className="flex flex-wrap gap-2">
                  {KINDS.map(k => (
                    <Button
                      key={k.kind}
                      type="button"
                      variant={kind === k.kind ? 'default' : 'outline'}
                      size="sm"
                      aria-pressed={kind === k.kind}
                      onClick={() => setKind(k.kind)}
                    >
                      {k.icon} {KIND_LABELS[k.kind]}
                    </Button>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="feedback-title">Otsikko</Label>
                <Input id="feedback-title" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder="Lyhyesti, mistä on kyse" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="feedback-description">Kuvaus</Label>
                <Textarea
                  id="feedback-description"
                  rows={6}
                  maxLength={5000}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={KINDS.find(k => k.kind === kind)?.placeholder}
                />
                <p className="text-xs text-muted-foreground">
                  Mukaan liitetään sivu, jolla olet ({location.pathname}), ja selaimesi tiedot. Älä kirjoita muiden henkilötietoja.
                </p>
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Peruuta</Button>
                <Button type="submit" disabled={loading}>{loading ? 'Lähetetään…' : 'Lähetä'}</Button>
              </DialogFooter>
            </form>
          </TabsContent>
          <TabsContent value="mine">
            {mine.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Et ole vielä lähettänyt palautetta.</p>
            ) : (
              <ul className="max-h-96 divide-y overflow-y-auto">
                {mine.map(f => (
                  <li key={f.id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{f.title}</span>
                      <Badge variant="outline">{KIND_LABELS[f.kind]}</Badge>
                      <Badge variant={f.status === 'NEW' ? 'secondary' : 'default'} className={cn(f.status === 'NEW' && 'text-muted-foreground')}>
                        {STATUS_LABELS[f.status]}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{formatDate(f.createdAt)}</p>
                    {f.issueUrl && (
                      <a href={f.issueUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                        Kehitystehtävä #{f.issueNumber} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
