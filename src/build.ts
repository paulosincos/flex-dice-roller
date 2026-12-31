/** What the buttons of the roller do to the formula that is typed. Pure, so it runs under plain Node. */
import { check } from 'diceglot';
import type { DicerollerDefaults } from 'diceglot';
import { coinFlag } from './coin.ts';
import type { Faces } from './coin.ts';
import { markerOf, notationChoice } from './engine.ts';
import { plainExplosions } from './explode.ts';
import type { Mark } from './explode.ts';
import { reviewFormula } from './review-formula.ts';
import { takeTexts } from './text-flags.ts';
import { NO_NAMES, readingNotation, splitFormula } from './notation.ts';
import type { MarkedNotation, NotationName, SelectableNotation } from './notation.ts';

/** How the text of the field is read. */
export interface Reading {
  /** The notation of a formula without a marker. */
  selected: SelectableNotation;
  known?: (name: string) => boolean;
  defaults?: DicerollerDefaults;
}

/** What compares two rolls: in Avrae, a sign right after a letter is of an operation (`k>3`), and in Rollem `>>` counts. */
const COMPARISON = /(^|[^a-z<>=!])(?:[<>]=?|[!=]=)(?![<>=])/i;

/** Where the first comparison of the whole formula starts (`1d20+4 >= 13`), or its end when there is none. Only the notations of the two bots have it. */
function comparedAt(formula: string, notation: NotationName): number {
  if (notation !== 'avrae' && notation !== 'rollem') return formula.length;
  let depth = 0;
  const plain = Array.from({ length: formula.length }, (_, i) => {
    if (')]'.includes(formula[i])) depth--;
    const inside = depth > 0;
    if ('(['.includes(formula[i])) depth++;
    return inside ? '0' : formula[i];
  }).join('');
  const m = COMPARISON.exec(plain);
  return m ? m.index + m[1].length : formula.length;
}

/** In Rollem, a count needs parentheses beside anything else: `7d10>>8` with +1 is `(7d10>>8)+1`. */
function closeCount(formula: string, changed: string): string {
  const [, times = '', count] = /^(\d+#)?(.*(?:>>|<<)\s*\d+)$/.exec(formula) ?? [];
  const at = count === undefined || changed === formula ? -1 : changed.indexOf(count);
  if (at < 0) return changed;
  const [before, after] = [changed.slice(0, at), changed.slice(at + count.length)];
  // With nothing beside it, or with more digits, it is another count.
  return (before === times && after === '') || /^\d/.test(after) ? changed : `${before}(${count})${after}`;
}

/** Changes the formula of a typed text; its marker and its free text stay after it, and so does what it is compared with. `change` also gets the notation that reads it. */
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
  const whole = head.trimEnd();
  const formula = whole.slice(0, comparedAt(whole, notation)).trimEnd();
  const changed = notation === 'rollem' ? closeCount(formula, change(formula, notation)) : change(formula, notation);
  return changed === '' ? '' : changed + head.slice(formula.length) + typed.slice(end);
}

/**
 * What Roll20 reads in another way, with no error. `cs6` counts only in Foundry VTT, and its `>5` leaves the 5 out. In
 * Avrae, `k3` keeps the dice that are 3, `kh2kl1` adds what each one keeps, and a division has no fraction. In Rollem, `!9` explodes on a 9 and above.
 */
const ONLY: Readonly<Partial<Record<NotationName, RegExp>>> = {
  avrae: /[<>=/.,]|[^d]%|[\d)%](?:e|m[ia]|p|r[aor]|k\d|k[hl]\d+k)/i,
  fvtt: /[<>=]|[\df](?:c[sf]|[rxmseo])/i,
  rollem: /[<>=#]|!\d|\+\+|--|\d(?:c|n|[dt]?a)|\b[bgw]\d/i,
};

/**
 * The same for RPG Dice Roller: `>5` leaves the 5 out, `!=3` explodes, the target of a group is for its total, and its `kh1` skips what is out, `kh3dl1`
 * and `kh2kl1` choose dice in another way, a count such as `(2.5)d6` is cut, and a half or a remainder below zero is another one.
 */
const ONLY_RPG = /[<>](?!=)|!=|\}\s*[<>=]|\{[^{},]*d(?:\d+|F[\d.]*)[a-z!][^{},]*\}\s*[kd]|k[hl]?\d+[kd]|d\d+[^-+*/,]*d[hl]?\d+k|[-/.][^()]*\)\s*d|round\(|[^d]%/i;

/** Would the notation of `marked` read it in another way, with no error? An `!i` of Dice Roller has the same in Roll20, but its `!` is only one more die. */
function changesIn(marked: MarkedNotation, notation: NotationName, formula: string, defaults?: DicerollerDefaults): boolean {
  const toRoll20 = marked === 'roll20';
  if (toRoll20 && notation === 'obsidiandiceroller') return reviewFormula(formula.replace(/([\d%])!i(?![!p\d<>=])/gi, '$1'), { defaults }) !== null;
  const pattern = toRoll20 && notation === 'rpgdiceroller' ? ONLY_RPG : ONLY[notation];
  return pattern?.test((toRoll20 ? plainExplosions(formula) : formula).replace(/\[[^\]]*\]/g, '')) ?? false;
}

/**
 * Marks a typed text for the first of `reads` when the notation that reads it is not one of them. When what was there
 * `before` would change its meaning in silence, it gets no marker, so the error of what was added shows.
 */
export function markFor(text: string, { selected, known = NO_NAMES, defaults }: Reading, reads: readonly MarkedNotation[], before = text): string {
  const split = splitFormula(text);
  if ('error' in split) return text;
  const notation = readingNotation(split.formula, split.flag, selected, known);
  if (notation === 'narrative' || reads.includes(notation)) return text;
  const plain = (formula: string) => (reads[0] === 'roll20' ? plainExplosions(formula) : formula);
  const was = splitFormula(before);
  if (!('error' in was) && changesIn(reads[0], notation, was.formula, defaults)) return text;
  return `${plain(split.formula)}${markerOf(reads[0])}${split.coin ? coinFlag(split.coin) : ''}`;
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
const LAST_DIE = /(\d*)d(\d+)(!i?|xo?|e\d+)?$/;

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
const DIE = /^(?<sign>[+-]?)\s*(?<count>\d*)(?<die>d(?:\d+|%|F))(?<before>(?:[<>]=?|=)\d+)?(?<explodes>!i?)?(?<after>(?:[<>]=?|=)\d+)?\s*$/i;
/** The same in the notations that write it in another way: `3d6cs>=5` and `3d6xcs>=5`, `3d6e6`, `3d6!>>5`. */
const DICE: Readonly<Partial<Record<NotationName, RegExp>>> = {
  avrae: /^(?<sign>[+-]?)\s*(?<count>\d*)(?<die>d(?:\d+|%))(?<explodes>e\d+)?\s*$/i,
  fvtt: /^(?<sign>[+-]?)\s*(?<count>\d*)(?<die>d(?:\d+|f))(?<before>cs(?:[<>]=?|=)?\d+)?(?<explodes>xo?)?(?<after>cs(?:[<>]=?|=)?\d+)?\s*$/i,
  rollem: /^(?<sign>[+-]?)\s*(?<count>\d*)(?<die>d(?:\d+|F))(?<explodes>!)?(?<after>>>\d+)?\s*$/i,
};

interface Die {
  sign: string;
  count: string;
  /** Its faces, with the `d`. */
  die: string;
  target?: string;
  explodes?: string;
}

function dieOf(text: string, notation?: NotationName): Die | null {
  const found = ((notation && DICE[notation]) ?? DIE).exec(text)?.groups;
  if (!found) return null;
  const { sign, count, die, before, explodes, after } = found as Record<string, string | undefined>;
  return { sign: sign ?? '', count: count ?? '', die: die ?? '', target: before ?? after, explodes };
}

/** What a button of a person writes, put at the end: with its sign, or with `+`. A die that is the last one already adds up, and a number alone is how many dice with a target there are. */
export function addText(formula: string, written: string, notation?: NotationName): string {
  const signed = /^\s*([+-])/.exec(written)?.[1];
  const text = written.trim().replace(/^[+-]\s*/, '');
  const die = dieOf(text, notation);
  const target = die?.target;
  if (formula === '') return signed === '-' ? `-${text}` : text;
  if (die && target && signed === undefined && /^[1-9]\d{0,3}$/.test(formula)) return `${Number(formula) * Number(die.count || 1)}${text.slice(die.count.length)}`;
  const terms = termsOf(formula);
  const { from } = terms[terms.length - 1];
  const last = die && dieOf(formula.slice(from), notation);
  // The explosion of the last die may have been changed by its button, and one more is as it is.
  const same = last && last.die.toLowerCase() === die.die.toLowerCase() && last.target === target && (last.sign === '-') === (signed === '-') && (die.explodes === undefined || last.explodes !== undefined);
  if (!same) return `${formula}${signed ?? '+'}${text}`;
  const count = Number(last.count || 1) + Number(die.count || 1);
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
  const count = Number(dieOf(text, notation)?.count || 1);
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
