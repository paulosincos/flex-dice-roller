/**
 * A roll that keeps its result in the note: `dice+: 1d20+5|signed → [17]+5 → +22`. Pure, so it runs under plain Node.
 */
import type { ValueOptions } from './format.ts';
import type { Line, Piece } from './lines.ts';
import { codesOf } from './note-codes.ts';
import { textFlag } from './text-flags.ts';
import { hasDice, writtenText } from './text.ts';
import type { RollData } from './text.ts';

const KEEPS = /^[dD]ice\+:/;

/** Where the arrow is: `→`, or `->` as it is typed. The link of a table and the text of a flag can have one inside. */
function arrowAt(code: string): { from: number; to: number } | null {
  let depth = 0;
  for (let i = 0; i < code.length; i++) {
    const flag = depth === 0 && code[i] === '|' ? textFlag(code, i) : null;
    if (flag) i = flag.end - 1;
    else if (code.startsWith('[[', i)) depth++;
    else if (code.startsWith(']]', i)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && code[i] === '→') return { from: i, to: i + 1 };
    else if (depth === 0 && code.startsWith('->', i)) return { from: i, to: i + 2 };
  }
  return null;
}

/** The code of a roll without the result kept in it, and that result; null when there is none, or the code keeps none. */
export function splitKept(code: string): { code: string; kept: string | null } {
  const at = KEEPS.test(code) ? arrowAt(code) : null;
  if (!at) return { code, kept: null };
  const kept = code.slice(at.to).trim();
  return { code: code.slice(0, at.from).trimEnd(), kept: kept === '' ? null : kept };
}

export function keepsResult(code: string): boolean {
  return KEEPS.test(code);
}

/** A code of a note that can be a roll, by what does not change when a result is written into it. */
export interface Place {
  /** Where it is in the note, backticks included. */
  from: number;
  to: number;
  /** The code as it is written, with its result. */
  written: string;
  /** The code without its result. */
  code: string;
  kept: string | null;
  /** How many places with the same code come before it. */
  nth: number;
}

/** The last note that was read: a note is drawn in many parts, and each one asks for its places. */
let last: { text: string; places: readonly Place[] } | null = null;

/** The places of the codes of a note, in order. */
export function placesOf(text: string): readonly Place[] {
  if (last?.text === text) return last.places;
  const seen = new Map<string, number>();
  const places = codesOf(text).map(({ start, end, code: written }) => {
    const { code, kept } = splitKept(written);
    const nth = seen.get(code) ?? 0;
    seen.set(code, nth + 1);
    return { from: start, to: end, written, code, kept, nth };
  });
  last = { text, places };
  return places;
}

/**
 * The place in `now` of the code that was the number `nth` of its equals in `then`, or null when nothing says which one
 * it is. A `dice-mod:` that was written is not there to be counted any more, so a number alone would point to another code.
 */
export function followPlace(then: string, now: string, { code, nth }: Pick<Place, 'code' | 'nth'>): Place | null {
  const equal = (text: string) => placesOf(text).filter((place) => place.code === code);
  const were = equal(then);
  const old: Place | undefined = were[nth];
  if (!old) return null;
  if (then === now) return old;
  const most = Math.min(then.length, now.length);
  let start = 0;
  while (start < most && then[start] === now[start]) start++;
  let end = 0;
  while (end < most && then[then.length - 1 - end] === now[now.length - 1 - end]) end++;
  // What did not change before the code, or after it, says where it is.
  const at = new Set<number>();
  if (old.to <= start) at.add(old.from);
  if (old.from >= then.length - end) at.add(old.from + now.length - then.length);
  const are = equal(now);
  const found = are.filter((place) => at.has(place.from));
  if (found.length === 1) return found[0];
  return are.length === were.length ? are[nth] : null;
}

/**
 * The text a roll keeps: always with its dice, and with its formula when it is not the one of the code. Without
 * `arrow` it has `=` before the result, as in notes that were written until 1.0.0-beta.10.
 */
export function keptText(data: RollData, formula: string, options: ValueOptions, arrow = true): string {
  // A backtick would end the code.
  return writtenText(data, { ...options, formula: false, label: data.formula === formula ? null : data.formula, dice: true, equal: !arrow, escape: false }).replace(/`/g, '');
}

/** The code as written in the note (`raw`, backticks included) with another result, or with none. */
export function withKept(raw: string, kept: string | null, inTable: boolean): string {
  const ticks = /^`+/.exec(raw)?.[0] ?? '`';
  const inside = raw.slice(ticks.length, raw.length - ticks.length);
  const at = arrowAt(inside);
  const code = (at ? inside.slice(0, at.from) : inside).trimEnd();
  if (kept === null) return `${ticks}${code}${/^\s/.test(code) ? ' ' : ''}${ticks}`;
  const text = inTable ? kept.replace(/\|/g, '\\|') : kept;
  return `${ticks}${code} → ${text}${/^\s/.test(code) ? ' ' : ''}${ticks}`;
}

/** The parts of `text` between the separators that are outside every bracket. */
function split(text: string, separator: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    if ('[({'.includes(text[i])) depth++;
    else if ('])}'.includes(text[i])) depth--;
    else if (depth === 0 && text.startsWith(separator, i)) {
      out.push(text.slice(from, i));
      from = i + separator.length;
      i = from - 1;
    }
  }
  out.push(text.slice(from));
  return out;
}

/** The dice of a written text: a dropped one is `~~2~~`. */
function readPieces(text: string): Piece[] {
  return text
    .split(/(~~.*?~~)/)
    .filter((part) => part !== '')
    .map((part) => (part.startsWith('~~') && part.length > 4 ? { die: part.slice(2, -2), dropped: true as const } : part));
}

function readLine(text: string, sign: string): Line {
  const parts = split(text, sign);
  const value = parts.pop() ?? '';
  const before = parts.join(sign);
  const label = /^([^:[\]]+): /.exec(before === '' ? value : before);
  const rest = (part: string) => (label ? part.slice(label[0].length) : part);
  return {
    ...(label ? { label: label[1] } : {}),
    value: { kind: 'written', text: before === '' ? rest(value) : value },
    highlight: null,
    pieces: before === '' ? null : readPieces(rest(before)),
  };
}

/** The results of a text with no formula before them; null when it is not the text of a roll. */
function readResults(text: string, formula: string, arrow: boolean): RollData | null {
  const sign = arrow ? ' → ' : ' = ';
  const [results, ...notes] = split(text, ' - ');
  if (notes.length > 1) return null;
  // Several results are apart by commas, and a comma can also be in the words of a table: then it reads as one.
  const parts = split(results, ', ');
  const several = parts.length > 1 && parts.every((part) => /^(?:[^:]+: )?(?:.*\[.*\].* [=→] )?[+-]?[\d.]+$/.test(part));
  const all = several ? parts : [results];
  if (arrow && all.some((part) => split(part, sign).length > 2)) return null;
  const lines = all.map((part) => readLine(part, sign));
  if (lines.some((line) => line.value.kind === 'written' && line.value.text === '')) return null;
  return { formula, lines, whole: null, notes, average: false };
}

/** The values are read as they were written. */
const WRITTEN: ValueOptions = { rounding: 'none', signed: false };

/**
 * Reads back what a roll wrote, for its code to show it as the settings say. Null when it is not such a text, because
 * it was changed by hand for one. `isFormula` tells a formula from a text of a table.
 */
export function readKept(kept: string, formula: string, isFormula: (text: string) => boolean): RollData | null {
  const written = kept.replace(/->/, '→');
  // With a `=` it is an older text, and its only arrow is the one after a formula.
  const arrow = split(written, ' = ').length === 1;
  const at = arrowAt(written);
  // An arrow can also be the one between the dice and their result. A row of a table is not read, and shows as it is.
  if (at && arrow && !/\[\[|^#/.test(formula)) {
    const data = readResults(written, formula, true);
    const pieces = data?.lines.flatMap((line) => (line.pieces ? [line.pieces] : [])) ?? [];
    if (data && pieces.length > 0 && pieces.every(hasDice) && keptText(data, formula, WRITTEN) === written) return data;
  }
  let rolled = formula;
  let text = written;
  if (at) {
    const before = written.slice(0, at.from).trim();
    if (!/\d/.test(before) || !isFormula(before)) return null;
    rolled = before;
    text = written.slice(at.to).trim();
  }
  const data = readResults(text, rolled, arrow);
  return data && keptText(data, formula, WRITTEN, arrow) === written ? data : null;
}
