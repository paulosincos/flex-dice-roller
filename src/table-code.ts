/** The codes that pick from a note: a link or a tag, and what comes after it. Pure. */
import { findLinks } from 'diceglot-roll20';
import { markedNotation } from './engine.ts';
import type { SelectableNotation } from './engine.ts';
import { splitFlags } from './links.ts';
import { wantOf } from './pick.ts';

/** The part of a note that a link names. A heading can have a path, such as `North#Loot`. */
export interface Section {
  kind: 'heading' | 'block';
  name: string;
}

export interface TableCode {
  /** Empty for the note of the code. */
  note: string;
  section: Section | null;
  /** By its number, from 1, or by its header. */
  column: number | string | null;
  /** How many rows, when it is not one. */
  rows?: number;
  /** What to pick, as `wantOf` gives it. */
  want?: string;
  /** Without its `#`. */
  tag?: string;
  /** One note of the tag, or only its link; without it, each note. */
  of?: 'one' | 'link';
}

/** The flags of a roll: a table does not have them, and they are not headers. */
const ROLL_FLAGS: ReadonlySet<string> = new Set([
  'dice', 'nodice', 'form', 'noform', 'rolls', 'norolls', 'avg', 'signed', 'nosigned', 'round', 'ceil', 'floor', 'noround',
  'paren', 'noparen', 'render', 'norender', 'none',
]);

/** The options of Dice Roller that are not read here: their codes stay as they are, for that plugin to roll. */
const isForDiceRoller = (word: string): boolean => word === 'xy' || word.startsWith('lookup=');

const canBeHeader = (word: string): boolean =>
  !ROLL_FLAGS.has(word) && markedNotation(word) === null && !isForDiceRoller(word) && !/^(?:text|label|coin)\(/i.test(word);

/** A number of 1 or more, or null. */
function columnNumber(word: string): number | null {
  const number = /^\d+$/.test(word) ? Number(word) : 0;
  return number > 0 ? number : null;
}

/** The note and the section of what is before the `|` of a link; null when it names neither. */
export function readTarget(text: string): Pick<TableCode, 'note' | 'section'> | null {
  const mark = text.search(/[#^]/);
  const note = (mark < 0 ? text : text.slice(0, mark)).trim();
  let section: Section | null = null;
  if (mark >= 0) {
    // Only a `^` that comes first is an id: `Note#2^3` is a heading.
    const byId = text[mark] === '^' || text[mark + 1] === '^';
    const name = text.slice(mark + (text.startsWith('#^', mark) ? 2 : 1)).trim();
    if (/[^#\s]/.test(name)) section = { kind: byId ? 'block' : 'heading', name };
  }
  return note === '' && !section ? null : { note, section };
}

/** What Obsidian takes in a tag: no spaces, and no punctuation but `-`, `_` and `/`. */
const TAG = /^[^\s\u2000-\u206F\u2E00-\u2E7F!"#$%&'()*+,.:;<=>?@[\\\]^`{|}~]+$/;

function readTag(written: string, words: readonly string[]): TableCode | null {
  const tag = written.replace(/\/+$/, '');
  if (!TAG.test(tag) || /^\d+$/.test(tag)) return null;
  const out: TableCode = { note: '', section: null, column: null, tag };
  for (const word of words) {
    const want = wantOf(word);
    if (want !== null) out.want = want;
    else if (word === 'link') out.of = 'link';
    else if (word === '-') out.of ??= 'one';
    else if (word !== '+') return null;
  }
  return out;
}

function readLink(text: string, words: readonly string[], inlineRolls: boolean): TableCode | null {
  const links = findLinks(text);
  if (links.length !== 1 || links[0].end !== text.length || words.length > 1) return null;
  const { start, inside, roll } = links[0];
  if (/[[\]]/.test(inside) || (inlineRolls && roll && words.length === 0)) return null;

  const pipe = inside.indexOf('|');
  const target = readTarget(pipe < 0 ? inside : inside.slice(0, pipe));
  const count = /^(?:(\d*)d|(\d+)\s*)?$/.exec(text.slice(0, start));
  if (!target || !count) return null;
  const byId = target.section?.kind === 'block';
  if (count[2] && !byId) return null;
  const rows = Number(count[1] || count[2] || 1);
  if (rows === 0) return null;

  const out: TableCode = { ...target, column: pipe < 0 ? null : columnNumber(inside.slice(pipe + 1).trim()) };
  if (rows > 1) out.rows = rows;
  if (words.length === 0) return out;

  const [word] = words;
  const column = columnNumber(word);
  const want = wantOf(word);
  if (want !== null) out.want = want;
  if (column !== null) out.column = column;
  else if (byId && canBeHeader(word)) out.column = word;
  else if (want === null) return null;
  return out;
}

/** Reads a code, such as `dice: 3d[[Note^id]]|Price`; null when it does not pick from a note. */
export function readTableCode(code: string, selected: SelectableNotation = 'roll20'): TableCode | null {
  const text = code.trim();
  if (!text.startsWith('dice:')) return null;
  const [first, ...rest] = splitFlags(text.slice('dice:'.length)).map((part) => part.trim());
  // An empty flag says nothing, as in a roll.
  const words = rest.filter((word) => word !== '');
  return first.startsWith('#') ? readTag(first.slice(1), words) : readLink(first, words, selected === 'roll20');
}

/** The first flag that a table does not take, as it was written; null when there is none, or when the code does not pick from a note. */
export function wrongTableFlag(code: string): string | null {
  const text = code.trim();
  if (!text.startsWith('dice:')) return null;
  const [first, ...rest] = splitFlags(text.slice('dice:'.length)).map((part) => part.trim());
  const reads = (words: readonly string[]) => (first.startsWith('#') ? readTag(first.slice(1), words) : readLink(first, words, false)) !== null;
  const words = rest.filter((word) => word !== '');
  if (words.some(isForDiceRoller) || !reads([])) return null;
  return words.find((_, i) => !reads(words.slice(0, i + 1))) ?? null;
}
