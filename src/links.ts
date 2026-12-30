/** The `[[...]]` of a formula: what is only a table, and the `|` that are not inside one. Pure. */
import { findLinks, isInlineRoll } from 'diceglot-roll20';
import { headerFormula } from './table-formula.ts';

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

/**
 * Is the formula `3[[Note^id]]` or `1d4+1[[Note^id]]`, the rows of a table? With a `d` alone, or without a number, it is a
 * table link like any other. The dice take what the header of a table does, so they are the same in every notation.
 */
export function isRowsOfTable(formula: string): boolean {
  const at = formula.indexOf('[[');
  if (at < 1 || !/^\[\[[^\]|#^]*#?\^[^\]]+\]\]$/.test(formula.slice(at))) return false;
  const count = formula.slice(0, at);
  return /^\d+\s*$/.test(count) || headerFormula(count) !== null;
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

/** An option of a table that comes from Dice Roller: any cell, or another formula to pick the row. It needs a block id. */
export const TABLE_OPTION = /^(?:xy$|lookup=)/;

/** Is the formula a table link alone, which Dice Roller reads as a table even when the Roll20 notation rolls it (`[[2d6]]`)? */
export function isDiceRollerTable(formula: string): boolean {
  return isRowsOfTable(formula) || NOT_DICE_LINK.test(formula);
}
