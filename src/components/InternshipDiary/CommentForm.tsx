// A comment written with the editor, by a job supervisor or a teacher: on a workday, the
// reason of a rejection, or on an osaaminen.
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import PlateEditor from '@/components/common/plate-editor';
import { hasRichTextContent } from '@/lib/rich-text';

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
export default function CommentForm({ initial = '', label = 'Kommentti', saveLabel, emptyError = 'Kirjoita kommentti.', onSave, onCancel }: CommentFormProps) {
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
