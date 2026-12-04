// The quick test being edited (issue #77) and its checks, the same as the backend's.

export interface DraftOption { key: string; text: string; isCorrect: boolean }
export interface DraftQuestion { key: string; text: string; options: DraftOption[] }

let next = 0;
export const newKey = () => `k${++next}`;

export const emptyQuestion = (): DraftQuestion => ({
  key: newKey(),
  text: '',
  options: [{ key: newKey(), text: '', isCorrect: true }, { key: newKey(), text: '', isCorrect: false }],
});

/** What is wrong with the questions, or null when they can be saved. */
export function draftError(questions: DraftQuestion[], passPercent: number): string | null {
  if (!Number.isInteger(passPercent) || passPercent < 1 || passPercent > 100) return 'Hyväksymisrajan pitää olla 1–100 %.';
  if (questions.length === 0) return 'Lisää vähintään yksi kysymys.';
  for (const [i, q] of questions.entries()) {
    const options = q.options.filter(o => o.text.trim());
    if (!q.text.trim()) return `Kysymykseltä ${i + 1} puuttuu teksti.`;
    if (options.length < 2) return `Kysymyksessä ${i + 1} pitää olla vähintään kaksi vaihtoehtoa.`;
    if (!options.some(o => o.isCorrect)) return `Kysymyksessä ${i + 1} pitää olla vähintään yksi oikea vastaus.`;
  }
  return null;
}

/** The questions for saving: empty options left out. */
export const toInput = (questions: DraftQuestion[]) => questions.map(q => ({
  text: q.text.trim(),
  options: q.options.filter(o => o.text.trim()).map(o => ({ text: o.text.trim(), isCorrect: o.isCorrect })),
}));

/** A saved quiz as a draft. */
export const toDraft = (questions: { text: string; options: { text: string; isCorrect?: boolean | null }[] }[]): DraftQuestion[] =>
  questions.map(q => ({ key: newKey(), text: q.text, options: q.options.map(o => ({ key: newKey(), text: o.text, isCorrect: Boolean(o.isCorrect) })) }));
