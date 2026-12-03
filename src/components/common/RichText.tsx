import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { isHtml, sanitizeRichText } from '@/lib/rich-text';

/**
 * Shows stored rich text: sanitized HTML, or plain text with its line breaks. An OSSI link
 * (e.g. "/themes/12") that opens in the same tab opens inside the app without a reload.
 */
const RichText = ({ text, empty = '-', className }: { text: string | null | undefined; empty?: string; className?: string }) => {
  const navigate = useNavigate();
  if (!text) return <p className={cn('text-muted-foreground', className)}>{empty}</p>;
  if (!isHtml(text)) return <p className={cn('whitespace-pre-line', className)}>{text}</p>;

  const openInApp = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest('a');
    const href = link?.getAttribute('href');
    if (!link || !href?.startsWith('/') || link.target === '_blank') return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };

  return <div className={cn('plate-editor-content', className)} onClick={openInApp} dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }} />;
};

export default RichText;
