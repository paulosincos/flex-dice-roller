/**
 * Which dice notation reads a formula, and the markers that say so. Pure, so it
 * runs under plain Node; the plugin reads the setting and the code.
 */
import { check, isName } from 'diceglot';
import type { DicerollerDefaults } from 'diceglot';
import { isNarrative } from 'diceglot-narrative';
import { coinFlag, readCoin } from './coin.ts';
import type { Faces } from './coin.ts';
import { markedNotation, markerOf, notationChoice, realHint } from './engine.ts';
import type { MarkedNotation, NotationName, SelectableNotation } from './engine.ts';
import { t } from './i18n.ts';
import { takeTexts } from './text-flags.ts';
import { readablePipes } from './note-codes.ts';
import { checkText } from './messages.ts';
import { isSeparator } from './table-read.ts';
import { splitFlags } from './links.ts';
import { unquoted } from './headings.ts';

export type { MarkedNotation, NotationName, SelectableNotation };

/** The notation of a new install, and of any saved value that is not a notation. */
export const DEFAULT_NOTATION: SelectableNotation = 'roll20';

/** The notation a saved setting holds. Anything that is not exactly one that can be selected is the default. */
export function readNotation(raw: unknown): SelectableNotation {
  const notation = markedNotation(raw);
  return notation === null || notation === 'basic' ? DEFAULT_NOTATION : notation;
}

/** Nothing is a known name. */
export const NO_NAMES = (): boolean => false;

/**
 * The notation that reads `formula`, the one rule for the notes, the dialog, the
 * history, the saved formulas and the checks:
 *
 * 1. a marker, such as `|roll20` or `|diceroller`, wins;
 * 2. else a formula of narrative dice (`2g1y`) is read as narrative dice, unless the
 *    whole formula is one word that is a known name (a saved formula, or a number
 *    field of the note): the name wins;
 * 3. else the selected notation reads it.
 *
 * `isKnownName` is only asked about a formula that is one word and looks like
 * narrative dice, so a program may read the fields of a note only then.
 */
export function readingNotation(formula: string, marker: MarkedNotation | null, selected: SelectableNotation, isKnownName: (name: string) => boolean): NotationName {
  if (marker === null && isNarrative(formula) && !(isName(formula) && isKnownName(formula))) return 'narrative';
  return marker ?? selected;
}

/**
 * A typed formula with its notation marker taken off: `2d6|diceroller` is `2d6` and
 * `'obsidiandiceroller'`. The faces of its coin (`1d2|coin(yn)`) are taken off too.
 * Case does not matter, an empty flag (`2d6|`) is ignored, and any other flag is an error, because the display flags make no sense outside a note.
 * The `|` inside a table link (`[[Arms#Damage|2]]`) is part of the formula.
 */
export function splitFormula(text: string): { formula: string; flag: MarkedNotation | null; coin: Faces | null } | { error: string } {
  const { rest, coin: said } = takeTexts(readablePipes(text), ['coin']);
  const [formula, ...flags] = splitFlags(rest);
  if (formula.trim() === '') return { error: t('error.empty') };
  const coin = said === null ? null : readCoin(said);
  if (said !== null && !coin) return { error: t('error.coin') };
  const found = new Set<MarkedNotation>();
  for (const raw of flags) {
    const flag = raw.trim();
    if (flag === '') continue;
    const marked = markedNotation(flag.toLowerCase());
    if (marked === null) return { error: /^coin\b/i.test(flag) ? t('error.coin') : t('error.flagsHere', { flag }) };
    found.add(marked);
  }
  if (found.size > 1) return { error: t('error.bothNotations') };
  return { formula: formula.trim(), flag: [...found][0] ?? null, coin };
}

/** The marker to write after a formula of `notation`, only when the selected notation would read it differently. Narrative dice need none. */
export function flagFor(notation: NotationName, selected: SelectableNotation): ReturnType<typeof markerOf> | '' {
  return notation === selected || notation === 'narrative' ? '' : markerOf(notation);
}

/** Is line `line` part of a Markdown table: a run of lines with `|` whose second line is the separator? */
export function inTable(lines: readonly string[], line: number): boolean {
  if (line < 0 || line >= lines.length || !lines[line].includes('|')) return false;
  let start = line;
  while (start > 0 && lines[start - 1].includes('|')) start--;
  const second = start + 1 < lines.length ? unquoted(lines[start + 1]) : '';
  return second.includes('|') && second.includes('-') && isSeparator(second);
}

/** In a table, a `|` in code must be `\|` or it splits the cell; one already escaped stays as it is. */
export function escapeInTable(code: string, lines: readonly string[], line: number): string {
  return inTable(lines, line) ? code.replace(/\\?\|/g, '\\|') : code;
}

/** What is wrong with a typed or saved formula (flags included), read by its own notation; null when it is fine. `defaults` are the count and faces the Dice Roller notation gives a die that omits them. */
export function formulaProblem(text: string, selected: SelectableNotation, isKnownName: (name: string) => boolean = NO_NAMES, defaults?: DicerollerDefaults): string | null {
  const split = splitFormula(text);
  if ('error' in split) return split.error;
  const checked = checkText(realHint(check(split.formula, { notation: notationChoice(readingNotation(split.formula, split.flag, selected, isKnownName), defaults) }), split.formula));
  return 'error' in checked ? checked.error : null;
}

/**
 * The inline code that "Insert roll" writes, backticks included: the formula, the
 * flag only when it is needed, and `\|` for the pipes when the line is in a table.
 */
export function insertRollCode(formula: string, notation: NotationName, selected: SelectableNotation, lines: readonly string[], line: number, coin: Faces | null = null): string {
  return escapeInTable(`\`dice: ${formula}${flagFor(notation, selected)}${coin ? coinFlag(coin) : ''}\``, lines, line);
}
