const normalize = (text: string | null | undefined) => (text ?? '').toLocaleLowerCase('fi');

/** Every word of the search appears in one of the texts. */
export function matchesSearch(search: string, ...texts: (string | null | undefined)[]) {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = texts.map(normalize).join(' ');
  return words.every(word => haystack.includes(word));
}
