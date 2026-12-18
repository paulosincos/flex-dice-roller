/**
 * "Check dice rolls in this vault": which formulas of a note, or of the
 * saved ones, are invalid in the Roll20 notation or read differently than in
 * the Dice Roller one. Pure, so it runs under plain Node; the plugin reads
 * the notes and shows the result.
 */
import { reviewFormula } from 'dice-parsers';
import type { Defaults, Review } from 'dice-parsers';
import { splitFormula } from './notation.ts';
import { findInlineCode, isDiceRollerTable } from './inline.ts';
import type { InlineRoll } from './inline.ts';

/** A formula to review and why. */
export interface Finding {
  formula: string;
  result: NonNullable<Review>;
}

/**
 * The formulas of a note's inline codes that need a look. Only the ones
 * without a notation marker count, since a marker already says which notation reads
 * them; table rolls are not formulas. `readInline` reads with the Roll20 notation, so a table link alone that it rolls
 * (`[[2d6]]`) is listed: Dice Roller read it as a table. A formula written twice shows once. `defaults` are the count and
 * faces a die that omits them has in the Dice Roller notation.
 */
export function reviewNote(text: string, readInline: (code: string) => InlineRoll | null, defaults?: Defaults): Finding[] {
  const found: Finding[] = [];
  const seen = new Set<string>();
  for (const span of findInlineCode(text)) {
    const roll = readInline(span.content);
    if (!roll || roll.notation !== null || seen.has(roll.formula)) continue;
    seen.add(roll.formula);
    const result = isDiceRollerTable(roll.formula) ? { reason: 'changed' as const } : reviewFormula(roll.formula, defaults);
    if (result) found.push({ formula: roll.formula, result });
  }
  return found;
}

/** The saved formulas that need a look, by name. A formula with a notation marker is left out, as in a note. */
export function reviewSaved(formulas: Record<string, string>, defaults?: Defaults): (Finding & { name: string })[] {
  const found: (Finding & { name: string })[] = [];
  for (const [name, saved] of Object.entries(formulas)) {
    const split = splitFormula(saved);
    if ('error' in split || split.flag !== null) continue;
    const result = reviewFormula(split.formula, defaults);
    if (result) found.push({ name, formula: split.formula, result });
  }
  return found;
}
