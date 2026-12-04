import { describe, it, expect } from 'vitest';
import { draftError, emptyQuestion, toDraft, toInput } from '../quiz-draft';

const question = (text: string, options: [string, boolean][]) => ({
  ...emptyQuestion(), text, options: options.map(([t, isCorrect], i) => ({ key: `o${i}`, text: t, isCorrect })),
});

describe('quiz draft', () => {
  it('tells what is missing, like the backend', () => {
    expect(draftError([], 80)).toMatch(/vähintään yksi kysymys/);
    expect(draftError([question('', [['a', true], ['b', false]])], 80)).toMatch(/Kysymykseltä 1 puuttuu teksti/);
    expect(draftError([question('K', [['a', true], ['', false]])], 80)).toMatch(/vähintään kaksi vaihtoehtoa/);
    expect(draftError([question('K', [['a', false], ['b', false]])], 80)).toMatch(/oikea vastaus/);
    expect(draftError([question('K', [['a', true], ['b', false]])], 0)).toMatch(/Hyväksymisrajan/);
    expect(draftError([question('K', [['a', true], ['b', false]])], 80)).toBeNull();
  });

  it('leaves out empty options when saving, and reads a saved quiz back', () => {
    const input = toInput([question(' K ', [[' a ', true], ['', false], ['b', false]])]);
    expect(input).toEqual([{ type: 'CHOICE', text: 'K', options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: false }] }]);
    const draft = toDraft([{ text: 'K', options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: null }] }]);
    expect(draft[0].options.map(o => [o.text, o.isCorrect])).toEqual([['a', true], ['b', false]]);
  });

  it('an open question needs only its text, and is saved without options (#78)', () => {
    const open = { ...emptyQuestion('OPEN'), text: 'Kerro omin sanoin' };
    expect(draftError([open], 80)).toBeNull();
    expect(draftError([{ ...open, text: '' }], 80)).toMatch(/puuttuu teksti/);
    expect(toInput([open])).toEqual([{ type: 'OPEN', text: 'Kerro omin sanoin', options: [] }]);
    expect(toDraft([{ type: 'OPEN', text: 'Kerro', options: [] }])[0].type).toBe('OPEN');
  });
});
