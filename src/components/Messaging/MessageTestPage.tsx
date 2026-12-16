// "Viesti Testi" (/message-test): a conversation between two OSSI users.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useSubscription } from '@apollo/client';
import { Plus, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  CONVERSATION_DELETED, CREATE_CONVERSATION, DELETE_CONVERSATION, GET_CONVERSATIONS,
  GET_MESSAGES, MESSAGE_RECEIVED, SEND_MESSAGE,
} from '@/graphql/Messaging';
import { useAuth } from '@/utils/auth-context';

interface Conversation {
  id: string;
  createdAt: string;
  participants: { email: string }[];
}

interface Message {
  id: string;
  content: string;
  createdAt: string;
  sender: { email: string };
}

export default function MessageTestPage() {
  const { userEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [selected, setSelected] = useState<Conversation | null>();
  const { data, loading } = useQuery<{ conversations: Conversation[] }>(GET_CONVERSATIONS, {
    fetchPolicy: 'no-cache',
  });
  const [createConversation, { loading: creating }] = useMutation<{ createConversation: Conversation }>(
    CREATE_CONVERSATION, { fetchPolicy: 'no-cache' });

  // Open the newest direct conversation on entry. After deletion, leave the page empty.
  const newest = data?.conversations
    .filter(room => room.participants.length === 2 && room.participants.some(user => user.email === userEmail))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  const conversation = selected === undefined ? newest : selected;
  const recipient = email.trim();

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!recipient || creating || recipient.toLowerCase() === userEmail.toLowerCase()) return;

    const result = await createConversation({ variables: { email: recipient } }).catch(() => null);
    if (result?.data?.createConversation) {
      setSelected(result.data.createConversation);
      setEmail('');
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Viesti Testi</h1>

      <Card className="gap-2 py-4">
        <CardHeader className="px-4">
          <CardTitle className="text-base">
            <h2>Uusi keskustelu</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4">
          <form onSubmit={handleCreate} className="space-y-2" noValidate>
            <Label htmlFor="recipient-email">Vastaanottajan sähköpostiosoite</Label>
            <div className="flex gap-2">
              <Input id="recipient-email" type="email" placeholder="nimi@esimerkki.fi"
                value={email} onChange={event => setEmail(event.target.value)} disabled={creating} />
              <Button type="submit" disabled={!recipient || creating}>
                <Plus className="size-4" /> Luo
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {conversation ? (
        <ConversationPanel key={conversation.id} conversation={conversation} onDeleted={() => {
          setSelected(current => current && current.id !== conversation.id ? current : null);
        }} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {loading ? 'Haetaan keskusteluja...' : 'Ei avointa keskustelua.'}
        </p>
      )}
    </div>
  );
}

interface ConversationPanelProps {
  conversation: Conversation;
  onDeleted: () => void;
}

function ConversationPanel({ conversation, onDeleted }: ConversationPanelProps) {
  const { userEmail } = useAuth();
  const other = conversation.participants.find(user => user.email !== userEmail);
  const variables = { conversationId: conversation.id };
  const [draft, setDraft] = useState('');
  const [received, setReceived] = useState<Message[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const [sendMessage, { loading: sending }] = useMutation<{ sendMessage: Message }>(
    SEND_MESSAGE, { fetchPolicy: 'no-cache' });
  const [deleteConversation, { loading: deleting }] = useMutation<{ deleteConversation: boolean }>(
    DELETE_CONVERSATION, { fetchPolicy: 'no-cache' });

  useSubscription<{ messageReceived: Message }>(MESSAGE_RECEIVED, {
    variables,
    fetchPolicy: 'no-cache',
    onData: ({ data }) => {
      const message = data.data?.messageReceived;
      if (message) setReceived(previous => [...previous, message]);
    },
  });
  useSubscription<{ conversationDeleted: string }>(CONVERSATION_DELETED, {
    variables,
    fetchPolicy: 'no-cache',
    onData: ({ data }) => {
      if (data.data?.conversationDeleted === conversation.id) onDeleted();
    },
  });

  const { data, loading } = useQuery<{ messages: Message[] }>(GET_MESSAGES, {
    variables,
    fetchPolicy: 'no-cache',
  });

  // The sender receives the same message through the mutation and the subscription.
  const byId = new Map((data?.messages ?? []).map(message => [message.id, message]));
  for (const message of received) byId.set(message.id, message);
  const messages = [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages.length]);

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending || deleting) return;

    const result = await sendMessage({ variables: { ...variables, content } }).catch(() => null);
    const message = result?.data?.sendMessage;
    if (message) {
      setReceived(previous => [...previous, message]);
      setDraft('');
    }
  }

  async function handleDelete() {
    setConfirmDelete(false);
    const result = await deleteConversation({ variables }).catch(() => null);
    if (result?.data?.deleteConversation) onDeleted();
  }

  return (
    <Card className="gap-4 py-4">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4">
        <CardTitle className="min-w-0 break-all text-base">
          <h2>{other?.email}</h2>
        </CardTitle>
        <Button type="button" variant="destructive" size="sm" disabled={deleting || sending}
          onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" /> Poista keskustelu
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 px-4">
        <ScrollArea className="h-64 rounded-md border">
          <div role="log" aria-label="Viestit" className="space-y-3 p-4">
            {messages.length === 0 && (
              <p className="text-sm text-muted-foreground">{loading ? 'Haetaan viestejä...' : 'Ei vielä viestejä.'}</p>
            )}
            {messages.map(message => {
              const own = message.sender.email === userEmail;
              return (
                <div key={message.id} className={own ? 'flex justify-end' : 'flex justify-start'}>
                  <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${own ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                    <p className="whitespace-pre-wrap wrap-anywhere">{message.content}</p>
                    <time className="mt-1 block text-xs opacity-80" dateTime={message.createdAt}>
                      {new Date(message.createdAt).toLocaleTimeString('fi-FI', { hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </div>
                </div>
              );
            })}
            <div ref={end} />
          </div>
        </ScrollArea>
        <form className="flex gap-2" onSubmit={handleSend}>
          <Input aria-label="Viesti" placeholder="Kirjoita viesti..." value={draft}
            onChange={event => setDraft(event.target.value)} disabled={sending || deleting} />
          <Button type="submit" disabled={!draft.trim() || sending || deleting}>
            <Send className="size-4" /> Lähetä
          </Button>
        </form>
      </CardContent>
      <ConfirmDialog
        open={confirmDelete}
        title="Poistetaanko keskustelu?"
        description="Keskustelu ja kaikki sen viestit poistetaan pysyvästi molemmilta osallistujilta."
        confirmText="Poista"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </Card>
  );
}
