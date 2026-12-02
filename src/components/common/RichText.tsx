import { cn } from '@/lib/utils';
import { isHtml, sanitizeRichText } from '@/lib/rich-text';

/** Shows stored rich text: sanitized HTML, or plain text with its line breaks. */
const RichText = ({ text, empty = '-', className }: { text: string | null | undefined; empty?: string; className?: string }) => {
  if (!text) return <p className={cn('text-muted-foreground', className)}>{empty}</p>;
  if (!isHtml(text)) return <p className={cn('whitespace-pre-line', className)}>{text}</p>;
  return <div className={cn('plate-editor-content', className)} dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }} />;
};

export default RichText;
