import { describe, expect, it } from 'vitest';
import { internalLink, normalizeWebAddress, parseInternalLink } from '../internal-links';

describe('internal links', () => {
  it('builds and parses theme and project links', () => {
    expect(internalLink('theme', 12)).toBe('/themes/12');
    expect(internalLink('project', '5')).toBe('/projects/5');
    expect(parseInternalLink('/themes/12')).toEqual({ kind: 'theme', id: '12' });
    expect(parseInternalLink('/projects/5/')).toEqual({ kind: 'project', id: '5' });
  });

  it('does not take other addresses as internal links', () => {
    expect(parseInternalLink('/projects/details/816')).toBeNull();
    expect(parseInternalLink('https://esedu.fi/themes/1')).toBeNull();
    expect(parseInternalLink(null)).toBeNull();
  });
});

describe('normalizeWebAddress', () => {
  it('adds https to an address without one', () => {
    expect(normalizeWebAddress('esedu.fi')).toBe('https://esedu.fi');
    expect(normalizeWebAddress(' https://kippo.esedu.fi/course?id=3 ')).toBe('https://kippo.esedu.fi/course?id=3');
    expect(normalizeWebAddress('mailto:etu.suku@esedu.fi')).toBe('mailto:etu.suku@esedu.fi');
  });

  it('refuses what is not a web address', () => {
    expect(normalizeWebAddress('')).toBeNull();
    expect(normalizeWebAddress('javascript:alert(1)')).toBeNull();
    expect(normalizeWebAddress('ei osoite')).toBeNull();
  });
});
