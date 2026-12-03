// A long text in a table cell cut to its width with "…"; the whole text shows on hover.
import { cn } from '@/lib/utils';

export default function TruncatedText({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text) return null;
  return <div className={cn('max-w-xs truncate', className)} title={text}>{text}</div>;
}
