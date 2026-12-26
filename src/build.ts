/** What the buttons of the roller do to the formula that is typed. Pure, so it runs under plain Node. */
import { check } from 'diceglot';
import type { DicerollerDefaults } from 'diceglot';
import { coinFlag } from './coin.ts';
import type { Faces } from './coin.ts';
import { markerOf, notationChoice } from './engine.ts';
import { plainExplosions } from './explode.ts';
import type { Mark } from './explode.ts';
import { takeTexts } from './text-flags.ts';
import { NO_NAMES, readingNotation, splitFormula } from './notation.ts';
import type { NotationName, SelectableNotation } from './notation.ts';

/** How the text of the field is read. */
export interface Reading {
  /** The notation of a formula without a marker. */
  selected: SelectableNotation;
  known?: (name: string) => boolean;
  defaults?: DicerollerDefaults;
}

/** Changes the formula of a typed text; its marker and its free text stay after it. `change` also gets the notation that reads it. */
export function editFormula(text: string, { selected, known = NO_NAMES, defaults }: Reading, change: (formula: string, notation: NotationName) => string): string {
  const typed = text.trim();
  const split = splitFormula(typed);
  let end = typed.length;
  let notation: NotationName = selected;
  if (!('error' in split)) {
    notation = readingNotation(split.formula, split.flag, selected, known);
    const checked = check(split.formula, { notation: notationChoice(notation, defaults) });
    end = checked.ok ? checked.end : split.formula.length;
  }
  const head = typed.slice(0, end);
  const formula = head.trimEnd();
  const changed = change(formula, notation);
  return changed === '' ? '' : changed + head.slice(formula.length) + typed.slice(end);
}

/** What Roll20 reads in another way than Foundry VTT, with no error: `cs6` counts only in the second, and its `>5` leaves the 5 out. */
const ONLY_FOUNDRY = /[<>=]|[\df](?:c[sf]|[rxmseo])/i;

/**
 * Marks a typed text for the first of `reads` when the notation that reads it is not one of them. A text of Foundry VTT
 * that would change its meaning in silence gets no marker, so the error of what was added shows.
 */
export function markFor(text: string, { selected, known = NO_NAMES }: Reading, reads: readonly SelectableNotation[]): string {
  const split = splitFormula(text);
  if ('error' in split) return text;
  const notation = readingNotation(split.formula, split.flag, selected, known);
  if (notation === 'narrative' || reads.includes(notation)) return text;
  const formula = reads[0] === 'roll20' ? plainExplosions(split.formula) : split.formula;
  if (notation === 'fvtt' && ONLY_FOUNDRY.test(formula.replace(/\[[^\]]*\]/g, ''))) return text;
  return `${formula}${markerOf(reads[0])}${split.coin ? coinFlag(split.coin) : ''}`;
}

/** Puts the faces of a coin after a typed text, in the place of the ones that it has. Null only takes them out. */
export const putCoin = (text: string, faces: Faces | null): string => takeTexts(text, ['coin']).rest.trimEnd() + (faces ? coinFlag(faces) : '');

/** Has it a `d2`? */
export const hasCoin = (formula: string): boolean => /(?:^|[^\w.])\d*d2(?![\d%])/i.test(formula);

/** Is it only coins, with nothing that they are added to? */
export const onlyCoins = (formula: string): boolean => /^\s*\d*d2\s*$/i.test(formula);

/** Takes every term that has a `d2` out. */
export const dropCoins = (formula: string): string => termsOf(formula).reduceRight((left, term) => (hasCoin(formula.slice(term.from, term.to)) ? cutTerm(left, term) : left), formula);

/** A die at the end of a formula: how many, its faces, and how it explodes. */
const LAST_DIE = /(\d*)d(\d+)(!i?|xo?)?$/;

/**
 * What a button of a die does to a formula: one more of the die at its end when it is the same, and that one keeps how it
 * explodes; if not, a new die, with `suffix` after it (`1d8!`).
 */
export function addDie(formula: string, faces: number, suffix: '' | Mark = ''): string {
  const one = `1d${faces}${suffix}`;
  if (formula === '') return one;
  const [die = '', count = '', size = '', explodes = ''] = LAST_DIE.exec(formula) ?? [];
  const before = formula.slice(0, formula.length - die.length);
  // In `x1d6` the die is not a term of its own.
  const same = size === String(faces) && /(?:^|[-+*/(\s])$/.test(before);
  return same ? `${before}${count === '' ? 2 : Number(count) + 1}d${faces}${explodes}` : `${formula}+${one}`;
}

/** A die, with a target that makes it a success and with an explosion: what one more of the same can join. */
const DIE = /^([+-]?)\s*(\d*)(d(?:\d+|%|F))((?:[<>]=?|=)\d+)?(!i?)?((?:[<>]=?|=)\d+)?\s*$/i;
/** The same in Foundry VTT: `3d6cs>=5`, `3d6xcs>=5`. */
const FOUNDRY_DIE = /^([+-]?)\s*(\d*)(d(?:\d+|f))(cs(?:[<>]=?|=)?\d+)?(xo?)?(cs(?:[<>]=?|=)?\d+)?\s*$/i;
const dieOf = (text: string, notation?: NotationName): RegExpExecArray | null => (notation === 'fvtt' ? FOUNDRY_DIE : DIE).exec(text);

/** What a button of a person writes, put at the end: with its sign, or with `+`. A die that is the last one already adds up, and a number alone is how many dice with a target there are. */
export function addText(formula: string, written: string, notation?: NotationName): string {
  const signed = /^\s*([+-])/.exec(written)?.[1];
  const text = written.trim().replace(/^[+-]\s*/, '');
  const die = dieOf(text, notation);
  const target = die && (die[4] ?? die[6]);
  if (formula === '') return signed === '-' ? `-${text}` : text;
  if (die && target && signed === undefined && /^[1-9]\d{0,3}$/.test(formula)) return `${Number(formula) * Number(die[2] || 1)}${text.slice(die[2].length)}`;
  const terms = termsOf(formula);
  const { from } = terms[terms.length - 1];
  const last = die && dieOf(formula.slice(from), notation);
  // The explosion of the last die may have been changed by its button, and one more is as it is.
  const same = last && last[3].toLowerCase() === die[3].toLowerCase() && (last[4] ?? last[6]) === target && (last[1] === '-') === (signed === '-') && (die[5] === undefined || last[5] !== undefined);
  if (!same) return `${formula}${signed ?? '+'}${text}`;
  const count = Number(last[2] || 1) + Number(die[2] || 1);
  return formula.slice(0, from) + formula.slice(from).trimEnd().replace(/^([+-]?\s*)\d*/, (_, sign: string) => `${sign}${count}`);
}

/** A part of a formula that is added to the others: where it starts, with its sign, and ends. */
export interface Term {
  from: number;
  to: number;
}

export function termsOf(formula: string): Term[] {
  const starts = [0];
  let depth = 0;
  let before = '';
  for (let i = 0; i < formula.length; i++) {
    const c = formula[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    // A sign after an operator is of a number (`2*-1`, `3d6>-1`), and does not start a term.
    else if (depth === 0 && (c === '+' || c === '-') && before !== '' && !'+-*/%<>=,'.includes(before)) starts.push(i);
    if (c !== ' ') before = c;
  }
  return starts.map((from, i) => ({ from, to: starts[i + 1] ?? formula.length }));
}

export const isDice = (formula: string, { from, to }: Term): boolean => /\d*d(?:\d|%|F|\[)/i.test(formula.slice(from, to));

export const hasDice = (formula: string): boolean => termsOf(formula).some((term) => isDice(formula, term));

/** Takes a term out, with its sign. */
export function cutTerm(formula: string, { from, to }: Term): string {
  const out = formula.slice(0, from) + formula.slice(to);
  return (from === 0 ? out.replace(/^\s*\+\s*/, '') : out).trim();
}

/** Puts `text` before what the formula has. */
export function joinFront(text: string, formula: string): string {
  return formula === '' || /^[+-]/.test(formula) ? text + formula : `${text}+${formula}`;
}

/** Takes the last die back: `2d20+2d6` then `2d20+1d6`, then `2d20`. With no die left, the last term goes. */
export function takeDie(formula: string, notation?: NotationName): string {
  const terms = termsOf(formula);
  const last = terms.filter((term) => isDice(formula, term)).pop() ?? terms[terms.length - 1];
  const text = formula.slice(last.from, last.to);
  const count = Number(dieOf(text, notation)?.[2] || 1);
  if (count <= 1) return cutTerm(formula, last);
  return `${formula.slice(0, last.from)}${text.replace(/\d+/, String(count - 1))}${formula.slice(last.to)}`.trim();
}

/** Changes the number at the end of the formula, or adds one: `1d20` with +1 is `1d20+1`, and with -1 again `1d20`. */
export function addNumber(formula: string, by: 1 | -1): string {
  if (formula === '') return String(by);
  const terms = termsOf(formula);
  const { from } = terms[terms.length - 1];
  const number = /^([+-]?)(\s*)(\d+)(\s*(?:\[[^\]]*\])?)$/.exec(formula.slice(from));
  if (!number) return `${formula}${by > 0 ? '+' : '-'}1`;
  const [, sign, space, digits, label] = number;
  const value = (sign === '-' ? -Number(digits) : Number(digits)) + by;
  const alone = terms.length === 1;
  if (value === 0 && !alone) return formula.slice(0, from).trimEnd();
  return `${formula.slice(0, from)}${value < 0 ? '-' : alone ? '' : '+'}${space}${Math.abs(value)}${label}`;
}
