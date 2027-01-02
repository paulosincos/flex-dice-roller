/**
 * What the editor of a roll works with: the parts as they are being changed, and where each die goes. The engine
 * decides that (`preview`), and here it becomes what the screen shows. Pure, so it runs under plain Node.
 */
import { DiceError, check, notesOfComment, preview } from 'diceglot';
import type { DicerollerDefaults, DiceMessage, Outcome, PartDie, PartPreview, PreviewDie, Redistribute, RollPart } from 'diceglot';
import { notationChoice } from './engine.ts';
import type { NotationName } from './engine.ts';

/** A part of the formula in the editor. */
export interface Row {
  /** The part as it fell, for the engine; null for a new one. */
  part: RollPart | null;
  op: '+' | '-';
  text: string;
  /** Taken out of the formula. It stays on the screen, and can come back. */
  removed: boolean;
  /** The places of the dice that were taken out, in the dice of the part. */
  out: number[];
}

/** The choices for a die that lost its place, in the order they are shown. */
export const REDISTRIBUTE: readonly Redistribute[] = ['none', 'samePart', 'removed', 'all'];

export function rowsOf(parts: readonly RollPart[]): Row[] {
  return parts.map((part) => ({ part, op: part.op ?? '+', text: part.text, removed: false, out: [] }));
}

export function newRow(): Row {
  return { part: null, op: '+', text: '', removed: false, out: [] };
}

/** The list for the engine. */
export function partsFrom(rows: readonly Row[]): RollPart[] {
  return rows.map(({ part, op, text, removed, out }) => ({
    ...part,
    op,
    text: removed ? '' : text,
    ...(part?.dice ? { dice: part.dice.map((die, i) => (out.includes(i) ? { ...die, out: true } : die)) } : {}),
  }));
}

/** Is it something else than the roll it started from? */
export function isChanged(rows: readonly Row[], parts: readonly RollPart[]): boolean {
  return rows.length !== parts.length || rows.some((row, i) => row.part !== parts[i] || row.removed || row.out.length > 0 || row.op !== (parts[i].op ?? '+') || row.text.trim() !== parts[i].text);
}

/** What a field shows: the text with its sign, which the first part only has when it subtracts. */
export function written(row: Row, first: boolean): string {
  return (row.op === '-' ? '-' : first || row.text === '' ? '' : '+') + row.text;
}

/** What a person typed in a field. Without a sign, it adds. */
export function typed(row: Row, value: string): Row {
  const [, sign, text] = /^\s*([+\-−]?)\s*(.*?)\s*$/.exec(value) ?? [];
  return { ...row, op: sign === '' || sign === '+' ? '+' : '-', text: text ?? '' };
}

/** One more or one less: of the bonus, or of the dice. Null when the text is something else, or cannot go that way. */
export function step(row: Row, by: 1 | -1): Row | null {
  if (/^\d+(\.\d+)?$/.test(row.text)) {
    // What is written in tenths stays in tenths.
    const places = row.text.split('.')[1]?.length ?? 0;
    const value = Number(((row.op === '-' ? -1 : 1) * Number(row.text) + by).toFixed(places));
    return { ...row, op: value < 0 ? '-' : '+', text: Math.abs(value).toFixed(places) };
  }
  // One term of dice alone: in `2d6*2` or `2d6+1d8` nobody could say what "one more" is.
  const dice = /^(\d*)(d(?:\d+|F|%)[^-+*/%\s()[\]{},]*(?:\[[^\]]*\])?)$/i.exec(row.text);
  if (!dice) return null;
  const count = (dice[1] === '' ? 1 : Number(dice[1])) + by;
  return count < 1 ? null : { ...row, text: `${count}${dice[2]}` };
}

/** Where a die goes. `from` and `to` are places in the list of parts. */
export type Chip =
  /** It stays in the part, or takes another place in it. */
  | { state: 'kept'; die: PreviewDie; own: number }
  /** It is not used any more. `own` is null for the die of an explosion, which has no place of its own. */
  | { state: 'discarded'; die: PreviewDie; own: number | null; out: boolean }
  /** It is used in the part `to` now. */
  | { state: 'gone'; die: PreviewDie; own: number; to: number }
  /** It came from the part `from`. */
  | { state: 'moved'; die: PreviewDie; from: number }
  | { state: 'new' };

const same = (own: PartDie, die: PreviewDie): boolean =>
  own.thrownIds.length > 0 ? own.thrownIds[0] === die.thrownIds[0] : die.thrownIds.length === 0 && own.die === die.die && own.rolls.join() === die.rolls.join();

/** The dice of each part, the ones it had in the order they fell, so none changes place under the finger. */
export function chipsOf(rows: readonly Row[], shown: readonly PartPreview[]): Chip[][] {
  const used = new Set<PreviewDie>();
  const found = rows.map((row, r) => {
    const dice = row.part?.dice ?? [];
    const goes = new Map<number, { die: PreviewDie; to: number }>();
    // Two dice with no number and the same face are told apart only by what happens to them.
    const order = dice.map((_, i) => i).sort((a, b) => Number(row.out.includes(b)) - Number(row.out.includes(a)));
    for (const i of order) {
      const out = row.out.includes(i);
      let best: { die: PreviewDie; to: number } | null = null;
      shown.forEach((part, to) => {
        for (const die of part.dice) {
          if (used.has(die) || die.from !== r || die.state === 'new' || !same(dice[i], die)) continue;
          if (!best || ((best.die.state === 'discarded') !== out && (die.state === 'discarded') === out)) best = { die, to };
        }
      });
      if (!best) continue;
      used.add((best as { die: PreviewDie }).die);
      goes.set(i, best);
    }
    return goes;
  });
  return rows.map((row, r) => {
    const part = shown[r];
    const news = part?.dice.filter((die) => die.state === 'new').length ?? 0;
    let left = news;
    const chips: Chip[] = [];
    (row.part?.dice ?? []).forEach((_, own) => {
      const place = found[r].get(own);
      if (!place) return;
      const { die, to } = place;
      const out = row.out.includes(own);
      if (die.state === 'discarded') chips.push({ state: 'discarded', die, own, out });
      else if (to !== r) chips.push({ state: 'gone', die, own, to });
      else chips.push({ state: 'kept', die, own });
      if (out && left > 0) {
        left--;
        chips.push({ state: 'new' });
      }
    });
    for (const die of part?.dice ?? []) {
      if (die.state === 'new' || (used.has(die) && die.from === r)) continue;
      // The die of an explosion that the part had: it is one of its dice now, or it is of no use.
      if (die.state === 'discarded') chips.push({ state: 'discarded', die, own: null, out: false });
      else chips.push({ state: 'moved', die, from: die.from ?? r });
    }
    while (left-- > 0) chips.push({ state: 'new' });
    return chips;
  });
}

/** How many dice stay, move, are new and are discarded. */
export interface Summary {
  kept: number;
  moved: number;
  new: number;
  discarded: number;
}

export type Preview =
  | { chips: Chip[][]; summary: Summary; /** There may be dice that only the roll tells. */ unknown: boolean }
  /** `row` is the part with the error, or null when it is of the whole formula. */
  | { error: DiceMessage; row: number | null };

/** The row an error of the engine is about, and the message without its place. */
export function errorOf(error: DiceMessage, rows: readonly Row[]): { error: DiceMessage; row: number | null } {
  if (error.code === 'part') {
    const { index, message } = error.vars;
    return { error: message, row: index - 1 };
  }
  if (error.code === 'unknownName') {
    const { name } = error.vars;
    const row = rows.findIndex(({ text, removed }) => !removed && text.split(/[^\p{L}\p{N}_]+/u).includes(name));
    if (row >= 0) return { error, row };
  }
  return { error, row: null };
}

/** What the roll will do with the dice, with nothing rolled. */
export function previewOf(rows: readonly Row[], notation: NotationName, redistribute: Redistribute, defaults?: DicerollerDefaults): Preview {
  let shown: PartPreview[];
  try {
    shown = preview(partsFrom(rows), { notation: notationChoice(notation, defaults), redistribute });
  } catch (e) {
    if (e instanceof DiceError) return errorOf(e.detail, rows);
    throw e;
  }
  const summary: Summary = { kept: 0, moved: 0, new: 0, discarded: 0 };
  for (const part of shown) for (const die of part.dice) summary[die.state]++;
  return { chips: chipsOf(rows, shown), summary, unknown: shown.some((part) => part.unknown) };
}

/** Which dice the roll makes new, in the order it rolls them. For dice of symbols, which have no numbers to tell them apart. */
export function freshOf(rows: readonly Row[], notation: NotationName, redistribute: Redistribute): boolean[] {
  const shown = preview(partsFrom(rows), { notation: notationChoice(notation), redistribute });
  return shown.flatMap((part) => part.dice.filter((die) => die.state !== 'discarded').map((die) => die.state === 'new'));
}

/** The free text after a formula, with the space before it: it is not in the parts, and the edited roll keeps it. */
export function freeText(formula: string, notation: NotationName, defaults?: DicerollerDefaults): string {
  const checked = check(formula, { notation: notationChoice(notation, defaults) });
  return checked.ok ? formula.slice(checked.end) : '';
}

/**
 * The formula of an edited roll, with the free text that the first one had. The engine did not see that text, so the note
 * about a piece of a roll in it is put back in `outcome`, which has to stay the same object: its tables are known by it.
 */
export function editedFormula(outcome: Outcome, first: string, notation: NotationName, defaults?: DicerollerDefaults): string {
  const formula = outcome.formula + freeText(first, notation, defaults);
  outcome.notes.unshift(...notesOfComment(formula, outcome.formula.length));
  return formula;
}
