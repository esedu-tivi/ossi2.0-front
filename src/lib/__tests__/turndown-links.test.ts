import { describe, expect, it } from 'vitest';
import TurndownService from 'turndown';
import MarkdownIt from 'markdown-it';
import { keepLinkTargets } from '../turndown-links';

describe('keepLinkTargets', () => {
  const turndown = keepLinkTargets(new TurndownService());

  it('keeps a link opening in a new tab as HTML, and others as Markdown', () => {
    const markdown = turndown.turndown('<p><a href="https://esedu.fi" target="_blank">Esedu</a> ja <a href="/themes/3">teema</a></p>');
    expect(markdown).toBe('<a href="https://esedu.fi" target="_blank" rel="noopener noreferrer">Esedu</a> ja [teema](/themes/3)');
  });

  it('renders back with the target', () => {
    const html = new MarkdownIt({ html: true }).render(turndown.turndown('<p><a href="/projects/5" target="_blank">Projekti</a></p>'));
    expect(html).toContain('<a href="/projects/5" target="_blank" rel="noopener noreferrer">Projekti</a>');
  });
});
