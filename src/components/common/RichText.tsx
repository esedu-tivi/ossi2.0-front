import { useState, type MouseEvent } from 'react';
import { useInAppLinks } from '@/hooks/useInAppLinks';
import { cn } from '@/lib/utils';
import { isHtml, sanitizeRichText } from '@/lib/rich-text';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

/**
 * Shows stored rich text: sanitized HTML, or plain text with its line breaks. An OSSI link
 * (e.g. "/themes/12") opens inside the app without a reload, and a click on an image opens
 * it larger.
 */
const RichText = ({ text, empty = '-', className }: { text: string | null | undefined; empty?: string; className?: string }) => {
  const openInApp = useInAppLinks();
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
  if (!text) return <p className={cn('text-muted-foreground', className)}>{empty}</p>;
  if (!isHtml(text)) return <p className={cn('whitespace-pre-line', className)}>{text}</p>;

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // An image in a link follows the link.
    if (target instanceof HTMLImageElement && !target.closest('a')) {
      setImage({ src: target.getAttribute('src') ?? target.src, alt: target.alt });
      return;
    }
    openInApp(event);
  };

  return (
    <>
      <div
        className={cn('rich-text [&_img]:cursor-zoom-in', className)}
        onClick={onClick}
        dangerouslySetInnerHTML={{ __html: sanitizeRichText(text) }}
      />
      <Dialog open={image !== null} onOpenChange={open => !open && setImage(null)}>
        <DialogContent className="max-h-[95vh] w-auto max-w-[95vw] sm:max-w-[95vw] p-2">
          <DialogTitle className="sr-only">{image?.alt || 'Kuva'}</DialogTitle>
          <DialogDescription className="sr-only">Kuva isompana. Sulje painamalla Esc.</DialogDescription>
          {image && <img src={image.src} alt={image.alt} className="max-h-[90vh] max-w-full rounded-md object-contain" />}
          {image?.alt && <p className="px-2 pb-1 text-center text-sm text-muted-foreground">{image.alt}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default RichText;
