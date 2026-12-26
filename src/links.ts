/** The `[[...]]` of a formula: what is only a table, and the `|` that are not inside one. Pure. */
import { findLinks, isInlineRoll } from 'diceglot-roll20';

/**
 * Splits a formula and its flags at the `|`, but not at the one inside a `[[...]]`, a table link or an inline roll:
 * `1d6+[[Arms#Damage|2]]|form` is two parts.
 */
export function splitFlags(text: string): string[] {
  const parts: string[] = [];
  const ends = new Map(findLinks(text).map((link) => [link.start, link.end]));
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '[') {
      const end = ends.get(i);
      if (end !== undefined) i = end - 1;
    } else if (text[i] === '|') {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

/** Is the formula `3[[Note^id]]`, the rows of a table? With a `d`, or without a number, it is a table link like any other. */
export function isRowsOfTable(formula: string): boolean {
  return /^\d+\s*\[\[[^\]|#^]*#?\^[^\]]+\]\]$/.test(formula);
}

/**
 * Dice Roller's table roller (`[[Note]]`, alone) and its `3d[[Note]]`: `parseTableRoll` says which of them is a
 * table, and the others stay code. Inside a formula, `[[...]]` is a table of the Roll20 notation,
 * or an inline roll (`[[2d6]]`, `1d[[2d4]]`), which is a dice roll like any other.
 */
const NOT_DICE_LINK = /^(?:\[\[([^[\]]*)\]\]|\d*d\[\[([^\]]*)\]\])$/;

/**
 * Is the formula only a table link, alone or after a number of rows (`3d`, or `3` before a block id)? Only the Roll20
 * notation has inline rolls: for the Dice Roller one, `[[2d6]]` is the table of a note named `2d6`, as in Dice Roller.
 */
export function isTableLink(formula: string, roll20: boolean): boolean {
  if (isRowsOfTable(formula)) return true;
  const m = NOT_DICE_LINK.exec(formula);
  if (!m) return false;
  const inside = m[1] ?? m[2];
  return !roll20 || inside.includes('[') || !isInlineRoll(inside);
}

/** Is the formula a table link alone, which Dice Roller reads as a table even when the Roll20 notation rolls it (`[[2d6]]`)? */
export function isDiceRollerTable(formula: string): boolean {
  return isRowsOfTable(formula) || NOT_DICE_LINK.test(formula);
}
