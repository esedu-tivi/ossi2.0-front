// Rich text is stored as HTML (from the Plate editor). Text saved before that may be
// plain text without tags.
import DOMPurify from 'dompurify';

export const isHtml = (text: string) => /<[a-z][^>]*>/i.test(text);

/** Removes everything but the formatting the editor produces. */
export const sanitizeRichText = (html: string) => DOMPurify.sanitize(html, {
  ALLOWED_TAGS: ['p', 'b', 'i', 'u', 'em', 'strong', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'br', 'img', 'iframe'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'allowfullscreen', 'frameborder'],
});

/** The text has content: words, or an image or embed (an empty editor gives "<p></p>"). */
export const hasRichTextContent = (text: string | null | undefined) =>
  !!text && (/<(img|iframe)\b/i.test(text) || text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '');
