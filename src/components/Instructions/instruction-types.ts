import { richTextPreview } from '@/lib/rich-text';

export type InstructionAudience = 'ALL' | 'STAFF';

export interface Instruction {
  id: string;
  title: string;
  category: string | null;
  content: string;
  audience: InstructionAudience;
  updatedAt: string;
  updatedBy: { id: string; firstName: string; lastName: string } | null;
}

/** The heading of the instructions without a category. */
export const NO_CATEGORY = 'Muut';

export const fiDateTime = (iso: string) =>
  new Date(iso).toLocaleString('fi-FI', { timeZone: 'Europe/Helsinki', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const normalize = (text: string) => text.toLocaleLowerCase('fi-FI');

/** The instructions whose title, category or text has every word of the search. */
export function searchInstructions(instructions: Instruction[], search: string) {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return instructions;
  return instructions.filter(i => {
    const text = normalize(`${i.title} ${i.category ?? ''} ${richTextPreview(i.content)}`);
    return words.every(word => text.includes(word));
  });
}

/** The instructions by category, in the order given (the server's: categories, then titles). */
export function byCategory(instructions: Instruction[]) {
  const groups = new Map<string, Instruction[]>();
  for (const instruction of instructions) {
    const category = instruction.category ?? NO_CATEGORY;
    groups.set(category, [...(groups.get(category) ?? []), instruction]);
  }
  return [...groups].map(([category, items]) => ({ category, items }));
}
