import type TurndownService from 'turndown';

const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/**
 * Keeps a link that opens in a new tab as HTML in the Markdown: Markdown links have no
 * target. The views render HTML within Markdown. Not needed once themes and projects are
 * stored as HTML (#41).
 */
export function keepLinkTargets(service: TurndownService) {
  service.addRule('linksWithTarget', {
    filter: node => node.nodeName === 'A' && !!(node as HTMLElement).getAttribute('target'),
    replacement: (content, node) => {
      const element = node as HTMLElement;
      const href = escapeAttribute(element.getAttribute('href') ?? '');
      const target = escapeAttribute(element.getAttribute('target') ?? '');
      return `<a href="${href}" target="${target}" rel="noopener noreferrer">${content}</a>`;
    },
  });
  return service;
}
