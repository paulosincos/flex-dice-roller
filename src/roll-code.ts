/** Which inline codes are rolls, and what their flags ask for. Pure. */
import { findLinks } from 'diceglot-roll20';
import { readCoin } from './coin.ts';
import type { Faces } from './coin.ts';
import { markedNotation } from './engine.ts';
import type { MarkedNotation, SelectableNotation } from './engine.ts';
import { t } from './i18n.ts';
import { TABLE_OPTION, isDiceRollerTable, isTableLink, splitFlags } from './links.ts';
import type { Rounding } from './number-text.ts';
import { lowerDice, takeTexts } from './text-flags.ts';

/** What the flags with no text say. Where it can be null, no flag was written, and the setting decides. */
interface Marks {
  /** The formula, before the result. */
  showFormula: boolean | null;
  /** The dice rolled, before the result. */
  showDice: boolean | null;
  /** The dice icon. */
  icon: boolean | null;
  signed: boolean | null;
  rounding: Rounding | null;
  /** The formula in parentheses, after the result. */
  paren: boolean;
  /** Asks for the average before the first click. */
  average: boolean;
  /** Hides that average until the click. */
  waits: boolean;
}

export interface RollCode extends Marks {
  /** What a click does with the result: only shows it, also keeps it in the code (`dice+:`), or writes it in the place of the code (`dice-mod:`). */
  kind: 'show' | 'keep' | 'write';
  /** With no flags, and no spaces around. */
  formula: string;
  /** The one of its marker, null with none, or `conflict` when two markers disagree, which is an error to show. */
  notation: MarkedNotation | 'conflict' | null;
  /** The first flag that does not work here, as it was written, which is an error to show too. */
  unknown: string | null;
  /** Shown in the place of the result. */
  text: string | null;
  /** Shown in the place of the formula. */
  label: string | null;
  /** What the faces of a `1d2` say. */
  coin: Faces | null;
}

const KINDS: ReadonlyMap<string, RollCode['kind']> = new Map([['', 'show'], ['-', 'show'], ['+', 'keep'], ['-mod', 'write']]);

const NO_MARKS: Marks = { showFormula: null, showDice: null, icon: null, signed: null, rounding: null, paren: false, average: false, waits: false };

const FLAGS: ReadonlyMap<string, Partial<Marks>> = new Map<string, Partial<Marks>>([
  ['form', { showFormula: true }],
  ['noform', { showFormula: false }],
  ['rolls', { showDice: true }],
  ['norolls', { showDice: false }],
  ['dice', { icon: true }],
  ['nodice', { icon: false }],
  ['signed', { signed: true }],
  ['nosigned', { signed: false }],
  ['round', { rounding: 'round' }],
  ['ceil', { rounding: 'up' }],
  ['floor', { rounding: 'down' }],
  ['noround', { rounding: 'none' }],
  ['paren', { paren: true }],
  ['noparen', { paren: false }],
  ['avg', { average: true }],
  ['none', { waits: true }],
  // Notes written for Dice Roller have these two, and here they have nothing to change.
  ['render', {}],
  ['norender', {}],
]);

/** Is it a Markdown link, a tag or Dataview, which others read? What is inside a `[[...]]` does not say so. */
function isForOthers(text: string): boolean {
  let outside = '';
  let from = 0;
  for (const link of findLinks(text)) {
    outside += `${text.slice(from, link.start)}[[]]`;
    from = link.end;
  }
  outside += text.slice(from);
  return outside.includes('](') || /(?:^|\W)dv\(/.test(outside) || /(?:^|\W)#[\p{L}\p{N}_/-]/u.test(outside);
}

/** Reads a code as a roll; null when it stays plain code. `selected` is the notation of the settings, for a code with no marker. */
export function readRollCode(code: string, selected: SelectableNotation = 'roll20'): RollCode | null {
  const start = /^dice([^:]{0,4}):/.exec(lowerDice(code));
  const kind = start && KINDS.get(start[1]);
  if (!kind) return null;
  const body = code.slice(start[0].length);

  const { rest, text, label, coin: said } = takeTexts(body);
  const coin = said === null ? null : readCoin(said);

  const [first, ...flags] = splitFlags(rest);
  const formula = first.trim();
  if (formula === '' || isForOthers(formula)) return null;
  const marks = { ...NO_MARKS };
  const notations = new Set<MarkedNotation>();
  let unknown = said !== null && !coin ? `coin(${said})` : null;
  for (const written of flags) {
    const flag = written.trim().toLowerCase();
    if (flag === '') continue;
    const notation = markedNotation(flag);
    const mark = FLAGS.get(flag);
    if (notation) notations.add(notation);
    else if (mark) Object.assign(marks, mark);
    else unknown ??= written.trim();
  }

  // It can be the column of a table: `[[2d6]]|2`.
  if (unknown !== null && isDiceRollerTable(formula)) return null;

  const [marked = null] = notations;
  // When two markers disagree, it is enough that one of them rolls the link: then there is a roll to show the error in.
  if (isTableLink(formula, marked ? notations.has('roll20') : selected === 'roll20')) return null;
  return { ...marks, showDice: marks.showDice ?? marks.showFormula, kind, formula, notation: notations.size > 1 ? 'conflict' : marked, unknown, text, label, coin };
}

/** What is wrong with the flags of a roll, or null. */
export function flagProblem(roll: Pick<RollCode, 'notation' | 'unknown'>): string | null {
  const name = roll.unknown;
  if (name !== null) {
    if (/^coin\(/i.test(name)) return t('error.coin');
    const exists = FLAGS.has(name.toLowerCase()) || markedNotation(name.toLowerCase()) !== null || TABLE_OPTION.test(name) || /^text\(.*\)$/is.test(name);
    return t(exists ? 'error.flagNotHere' : 'error.unknownFlag', { name });
  }
  return roll.notation === 'conflict' ? t('error.bothNotations') : null;
}
