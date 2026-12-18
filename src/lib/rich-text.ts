// Rich text is stored as HTML (from the Plate editor). Text saved before that may be
// plain text without tags.
import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';

export const isHtml = (text: string) => /<[a-z][^>]*>/i.test(text);

// A link to another site (http/https) opens in a new tab, also one pasted into the text or saved
// before the editor's "new tab" choice, so that e.g. a student's report stays open. OSSI's own
// links ("/themes/12") open inside the app. A link opening in a new tab always gets rel, so the
// new page cannot reach this one.
DOMPurify.addHook('afterSanitizeAttributes', node => {
  if (node.tagName !== 'A') return;
  if (/^https?:\/\//i.test(node.getAttribute('href') ?? '')) node.setAttribute('target', '_blank');
  if (node.getAttribute('target') === '_blank') node.setAttribute('rel', 'noopener noreferrer');
});

/** Removes everything but the formatting the editor produces. */
export const sanitizeRichText = (html: string) => DOMPurify.sanitize(html, {
  ALLOWED_TAGS: ['p', 'b', 'i', 'u', 'em', 'strong', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'br', 'img', 'iframe'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'allowfullscreen', 'frameborder'],
});

/** The text has content: words, or an image or embed (an empty editor gives "<p></p>"). */
export const hasRichTextContent = (text: string | null | undefined) =>
  !!text && (/<(img|iframe)\b/i.test(text) || text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '');

/** Stored rich text as one line of plain text, e.g. for a table cell. */
export const richTextPreview = (text: string | null | undefined) => {
  if (!text) return '';
  const plain = isHtml(text)
    ? new DOMParser().parseFromString(sanitizeRichText(text.replace(/<\/(p|li|h[1-3]|blockquote)>|<br\s*\/?>/gi, '$& ')), 'text/html').body.textContent ?? ''
    : text;
  return plain.replace(/\s+/g, ' ').trim();
};

const markdown = new MarkdownIt({ html: true });

/**
 * A theme's or project's stored text as HTML. Until they are stored as HTML (#41), the text
 * is Markdown that may contain HTML (e.g. links opening in a new tab, embeds, and text from
 * the old OSSI), rendered as the teacher's views do.
 */
export const storedTextToHtml = (text: string | null | undefined) => (text ? markdown.render(text) : '');
