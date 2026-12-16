/**
 * Which dice notation reads a formula, and the markers that say so. Pure, so it
 * runs under plain Node; the plugin reads the setting and the code.
 */
import { check, isName, isNarrative } from 'dice-parsers';
import type { Defaults, Notation, SelectableNotation } from 'dice-parsers';
import { t } from './i18n.ts';
import { unescapeCode } from './inline.ts';
import { checkText } from './messages.ts';
import { SEPARATOR, splitFlags } from './table.ts';

/** The notations a user can select in the settings or write as a marker (`|roll20`, `|diceroller`). */
export type { SelectableNotation };

/** The notation of a new install, and of any saved value that is not a notation. */
export const DEFAULT_NOTATION: SelectableNotation = 'roll20';

/** The notation a saved setting holds. Anything that is not exactly one of the two notations is the default. */
export function readNotation(raw: unknown): SelectableNotation {
  return raw === 'roll20' || raw === 'diceroller' ? raw : DEFAULT_NOTATION;
}

/** The notation of a formula once the narrative dice are left out: its marker, or else the selected notation. */
export function effectiveNotation(marker: SelectableNotation | null, selected: SelectableNotation): SelectableNotation {
  return marker ?? selected;
}

/** Nothing is a known name. */
export const NO_NAMES = (): boolean => false;

/**
 * The notation that reads `formula`, the one rule for the notes, the dialog, the
 * history, the saved formulas and the checks:
 *
 * 1. a marker (`|roll20`, `|diceroller`) wins;
 * 2. else a formula of narrative dice (`2g1y`) is read as narrative dice, unless the
 *    whole formula is one word that is a known name (a saved formula, or a number
 *    field of the note): the name wins;
 * 3. else the selected notation reads it.
 *
 * `isKnownName` is only asked about a formula that is one word and looks like
 * narrative dice, so a program may read the fields of a note only then.
 */
export function readingNotation(formula: string, marker: SelectableNotation | null, selected: SelectableNotation, isKnownName: (name: string) => boolean): Notation {
  if (marker === null && isNarrative(formula) && !(isName(formula) && isKnownName(formula))) return 'narrative';
  return effectiveNotation(marker, selected);
}

/**
 * A typed formula with its notation marker taken off: `2d6|diceroller` is `2d6` and
 * `'diceroller'`. Case does not matter, an empty flag (`2d6|`) is ignored, and any
 * other flag is an error, because the display flags make no sense outside a note.
 * The `|` inside a table link (`[[Arms#Damage|2]]`) is part of the formula.
 */
export function splitFormula(text: string): { formula: string; flag: SelectableNotation | null } | { error: string } {
  const [formula, ...flags] = splitFlags(unescapeCode(text));
  if (formula.trim() === '') return { error: t('error.empty') };
  const found = new Set<SelectableNotation>();
  for (const raw of flags) {
    const flag = raw.trim();
    switch (flag.toLowerCase()) {
      case '':
        break;
      case 'roll20':
      case 'diceroller':
        found.add(flag.toLowerCase() as SelectableNotation);
        break;
      default:
        return { error: t('error.flagsHere', { flag }) };
    }
  }
  if (found.size > 1) return { error: t('error.bothNotations') };
  return { formula: formula.trim(), flag: [...found][0] ?? null };
}

/** The marker to write after a formula of `notation`, only when the selected notation would read it differently. Narrative dice need none. */
export function flagFor(notation: Notation, selected: SelectableNotation): '|roll20' | '|diceroller' | '' {
  return notation === selected || notation === 'narrative' ? '' : `|${notation}`;
}

/** Is line `line` part of a Markdown table: a run of lines with `|` whose second line is the separator? */
function inTable(lines: readonly string[], line: number): boolean {
  if (line < 0 || line >= lines.length || !lines[line].includes('|')) return false;
  let start = line;
  while (start > 0 && lines[start - 1].includes('|')) start--;
  const second = lines[start + 1];
  return second !== undefined && second.includes('|') && second.includes('-') && SEPARATOR.test(second);
}

/** In a table, a `|` in code must be `\|` or it splits the cell; one already escaped stays as it is. */
export function escapeInTable(code: string, lines: readonly string[], line: number): string {
  return inTable(lines, line) ? code.replace(/\\?\|/g, '\\|') : code;
}

/** What is wrong with a typed or saved formula (flags included), read by its own notation; null when it is fine. `defaults` are the count and faces the Dice Roller notation gives a die that omits them. */
export function formulaProblem(text: string, selected: SelectableNotation, isKnownName: (name: string) => boolean = NO_NAMES, defaults?: Defaults): string | null {
  const split = splitFormula(text);
  if ('error' in split) return split.error;
  const checked = checkText(check(split.formula, { notation: readingNotation(split.formula, split.flag, selected, isKnownName), defaults }));
  return 'error' in checked ? checked.error : null;
}

/**
 * The inline code that "Insert roll" writes, backticks included: the formula, the
 * flag only when it is needed, and `\|` for the pipes when the line is in a table.
 */
export function insertRollCode(formula: string, notation: Notation, selected: SelectableNotation, lines: readonly string[], line: number): string {
  return escapeInTable(`\`dice: ${formula}${flagFor(notation, selected)}\``, lines, line);
}
