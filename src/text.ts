/**
 * The text of a roll, `1d20+5 → [17]+5 → 22`, written in one place for all that writes one: the history, what is
 * copied, and what goes into a note. Pure, so it runs under plain Node.
 */
import type { Outcome } from 'diceglot';
import { coinText, hasWords } from './coin.ts';
import type { Coin } from './coin.ts';
import { itemText, listSeparator } from './format.ts';
import type { ValueOptions } from './format.ts';
import { t } from './i18n.ts';
import { linesOf, plainText } from './lines.ts';
import type { Line, Lines, Piece } from './lines.ts';
import { formulaNotes, noteTexts } from './messages.ts';
import { picksOf, together } from './picks.ts';
import type { TablePick } from './picks.ts';
import type { Drawn } from './table-pick.ts';

/** A roll as it is shown and kept: what was rolled, and the lines of its result. */
export interface RollData extends Lines {
  /** The formula that was rolled, without a flag. */
  formula: string;
  /** What the engine says about the result, such as a critical failure. */
  notes: string[];
  /** The ones of `notes` that have a piece of the formula in them, which the players never see. */
  formulaNotes?: string[];
  average: boolean;
  /** What is wrong with the table a row came from. */
  warning?: string;
  /** How the rows of its tables were picked. A roll of an older history does not say it. */
  picks?: TablePick[];
}

/** One coin alone, and the ones that came from its explosion: its result is a word for each, with no number and no die beside it, and neither of its faces is a critical, as a 1 or a 6 of other dice is. */
export const withCoin = (line: Line, coin: Coin): Line => ({ ...line, highlight: null, pieces: null, coin });

/** The formula of a roll as it is shown: the one of a coin says which coin it was. */
export function formulaText({ formula, lines }: Pick<RollData, 'formula' | 'lines'>): string {
  const coin = lines[0]?.coin;
  return coin ? coinText(formula, coin, t('dialog.coin')) : formula;
}

/** Is it a term of dice and nothing else, also when a saved formula or parentheses have it? */
function isOneTerm(node: Outcome['trace'] | undefined): boolean {
  if (node?.kind === 'name') return isOneTerm(node.formula?.root);
  return node?.kind === 'paren' ? isOneTerm(node.expr) : node?.kind === 'dice';
}

/** The faces of one coin and of the ones that came from its explosion, as they came; null for any other roll, and when the result is not what they add up to. */
function tossesOf({ dice, trace, average }: Outcome, line: Line): number[] | null {
  if (average || dice.length === 0 || !isOneTerm(trace) || line.value.kind !== 'number') return null;
  const coins = dice.every((die, i) => (i === 0 ? die.from === null : die.from === dice[0].id) && die.min === 1 && die.max === 2 && die.kept && !die.success && !die.failure);
  if (!coins || line.value.value !== dice.reduce((sum, die) => sum + die.value, 0)) return null;
  // A `!!` is one die, with every throw in it. The throws of a reroll are not of the result.
  return dice.flatMap((die) => (die.exploded && !die.rerolled && !die.unique ? die.rolls : [die.natural]));
}

/** `coin` is what a `d2` has on its faces. */
export function rollData(formula: string, outcome: Outcome, coin?: Coin): RollData {
  const { lines, whole } = linesOf(outcome);
  // The text of a table alone is its own breakdown, and its links are not dice.
  const own = lines.map((line) => (line.value.kind === 'text' && line.pieces && plainText(line.pieces) === line.value.text ? { ...line, pieces: null } : line));
  const tosses = coin && hasWords(coin) && own.length === 1 ? tossesOf(outcome, own[0]) : null;
  if (coin && tosses) own[0] = { ...withCoin(own[0], coin), ...(tosses.length > 1 ? { tosses } : {}) };
  const picks = picksOf(outcome);
  const about = formulaNotes(outcome);
  return { formula, lines: own, whole, notes: noteTexts(outcome), ...(about.length > 0 ? { formulaNotes: about } : {}), average: outcome.average, ...(picks.length > 0 ? { picks } : {}) };
}

/** What the players see of a roll: nothing that has a piece of its formula. */
export function forPlayers<T extends Pick<RollData, 'notes' | 'formulaNotes'>>({ formulaNotes: about = [], ...roll }: T): Omit<T, 'formulaNotes'> {
  return { ...roll, notes: roll.notes.filter((note) => !about.includes(note)) };
}

/** The rows of a table roller (`dice: [[Arms^id]]`) as a roll: each row is a result, and its die, if it has one, is what picked it. */
export function tableData(link: string, rows: readonly Drawn[]): RollData {
  const warning = rows.find((row) => row.warning)?.warning;
  const picks = together(rows.flatMap(({ by, count }): TablePick[] => [...(count ? [{ by: { count: count.formula }, rolls: [count.total] }] : []), ...(by ? [{ by }] : [])]));
  return {
    formula: link,
    lines: rows.map(({ roll, cells, none, from, box, cite }) => ({
      // The die of a gap always shows, or nobody would know why there is no row.
      value: { kind: 'text', text: none ? `${roll} → ${cells[0]}` : cells.join(' · ') },
      highlight: null,
      pieces: roll === null || none ? null : ['[', { die: String(roll) }, ']'],
      ...(from !== undefined ? { from } : {}),
      ...(box ? { box } : {}),
      ...(cite ? { cite } : {}),
    })),
    whole: null,
    notes: [],
    average: false,
    ...(warning ? { warning } : {}),
    ...(picks.length > 0 ? { picks } : {}),
  };
}

/** Does each result have a place of its own, one below the other? A text of several lines does, and so do several texts of notes. */
export const inBoxes = (roll: Pick<RollData, 'lines'>): boolean => roll.lines.some((line) => line.box) || (roll.lines.length > 1 && roll.lines.some((line) => line.cite));

/** The same roll for a place that has one line for it: a text of several lines is only its link. */
export function inOneLine<T extends Pick<RollData, 'lines'>>(roll: T): T {
  if (!inBoxes(roll)) return roll;
  const lines = roll.lines.map((line): Line => {
    const { value, highlight, pieces, from } = line;
    return line.box && from ? { value: { kind: 'text', text: `[[${from}]]` }, highlight, pieces, from } : { value, highlight, pieces, ...(from ? { from } : {}) };
  });
  return { ...roll, lines };
}

export interface TextOptions extends ValueOptions {
  /** The formula, before an arrow. */
  formula: boolean;
  /** What is written in the place of the formula, also without `formula`. */
  label?: string | null;
  /** What is written before all of it, with a colon. */
  title?: string;
  /** The dice of each result, and an arrow after them. */
  dice: boolean;
  /** Writes `=` and not `→` after the dice, as some older notes have it. */
  equal?: boolean;
  /** Escapes what Markdown would read in the dice, such as `[3, 4]`. */
  escape: boolean;
}

/** Are there dice in these pieces? Some faces of the Dice Roller notation write themselves (`[1, 5], 1S`), in a text. */
export function hasDice(pieces: readonly Piece[] | null): boolean {
  return pieces !== null && pieces.some((piece) => typeof piece !== 'string' || piece.includes('['));
}

/** The value of a line, without its label. */
export function lineValue(roll: Pick<RollData, 'average'>, line: Line, options: ValueOptions): string {
  if (line.value.kind === 'written') return line.value.text;
  const { coin, value, tosses } = line;
  if (coin && value.kind === 'number') return (tosses ?? [value.value]).map((face) => coin[face === 1 ? 0 : 1]).join(', ');
  return itemText(value, roll.average, options);
}

/** The same dice with at most `max` of them; `+80` says how many were left out. */
export function cutPieces(pieces: readonly Piece[], max: number): Piece[] {
  const out: Piece[] = [];
  let shown = 0;
  let left = 0;
  const close = () => {
    if (left === 0) return;
    const last = out[out.length - 1];
    out.push(typeof last === 'string' && last.endsWith('[') ? `+${left}` : `, +${left}`);
    left = 0;
  };
  pieces.forEach((piece, i) => {
    if (typeof piece !== 'string') {
      if (shown < max) {
        shown++;
        out.push(piece);
      } else left++;
      return;
    }
    // The comma before a die that is left out goes with it.
    if (piece === ', ' && shown >= max && typeof pieces[i + 1] === 'object') return;
    close();
    out.push(piece);
  });
  close();
  return out;
}

const escaped = (text: string): string => text.replace(/([*[\]])/g, '\\$1');

/** The results of a roll as text, each with its dice when they are asked for. */
export function writtenText(roll: RollData, options: TextOptions): string {
  const plain = options.escape ? escaped : (text: string) => text;
  const dice = (pieces: readonly Piece[]) => pieces.map((piece) => (typeof piece === 'string' ? plain(piece) : piece.dropped ? `~~${plain(piece.die)}~~` : plain(piece.die))).join('');
  const results = roll.lines.map((line) => {
    // A text that came from a table is Markdown, and is written as it is.
    const value = lineValue(roll, line, options);
    const written = line.value.kind === 'text' ? value : plain(value);
    const before = options.dice && line.pieces && hasDice(line.pieces) ? `${dice(line.pieces)} ${options.equal && line.value.kind !== 'text' ? '=' : '→'} ` : '';
    return `${line.label ? `${plain(line.label)}: ` : ''}${before}${written}`;
  });
  const whole = options.dice && roll.whole && hasDice(roll.whole) ? `${dice(roll.whole)} ${options.equal ? '=' : '→'} ` : '';
  const notes = roll.notes.length > 0 ? ` - ${plain(roll.notes.join(', '))}` : '';
  const formula = options.label ?? (options.formula ? formulaText(roll) : null);
  const start = `${options.title ? `${plain(options.title)}: ` : ''}${formula === null ? '' : `${plain(formula)} → `}`;
  if (inBoxes(roll)) return [start.trim(), ...results].filter((part) => part !== '').join('\n\n');
  return `${start}${whole}${results.join(listSeparator(roll.lines))}${notes}`;
}

/** The results alone, without their dice and without what the engine says about them. */
export function resultText(roll: Omit<RollData, 'formula'>, options: ValueOptions): string {
  return writtenText({ ...roll, formula: '', notes: [] }, { ...options, formula: false, dice: false, escape: false });
}
