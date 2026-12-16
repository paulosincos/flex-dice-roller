/**
 * "Check dice rolls in this vault": which formulas of a note, or of the
 * saved ones, are invalid in the Roll20 engine or read differently than in
 * the Dice Roller one. Pure, so it runs under plain Node; the plugin reads
 * the notes and shows the result.
 */
import { reviewFormula } from 'dice-parsers';
import type { Review } from 'dice-parsers';
import { splitFormula } from './engine.ts';
import { findInlineCode } from './inline.ts';
import type { InlineRoll } from './inline.ts';

/** A formula to review and why. */
export interface Finding {
  formula: string;
  result: NonNullable<Review>;
}

/**
 * The formulas of a note's inline codes that need a look. Only the ones
 * without an engine marker count, since a marker already says which engine reads
 * them; table rolls are not formulas. A formula written twice shows once.
 */
export function reviewNote(text: string, readInline: (code: string) => InlineRoll | null): Finding[] {
  const found: Finding[] = [];
  const seen = new Set<string>();
  for (const span of findInlineCode(text)) {
    const roll = readInline(span.content);
    if (!roll || roll.engine !== null || seen.has(roll.formula)) continue;
    seen.add(roll.formula);
    const result = reviewFormula(roll.formula);
    if (result) found.push({ formula: roll.formula, result });
  }
  return found;
}

/** The saved formulas that need a look, by name. A formula with an engine marker is left out, as in a note. */
export function reviewSaved(formulas: Record<string, string>): (Finding & { name: string })[] {
  const found: (Finding & { name: string })[] = [];
  for (const [name, saved] of Object.entries(formulas)) {
    const split = splitFormula(saved);
    if ('error' in split || split.flag !== null) continue;
    const result = reviewFormula(split.formula);
    if (result) found.push({ name, formula: split.formula, result });
  }
  return found;
}
