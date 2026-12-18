/**
 * Table rollers such as `dice: [[Monsters#Swamp]]`: which note and table a code
 * points at, how a table is read out of the note's text, and which row a roll
 * picks. Pure, so it runs under plain Node; main.ts reads the note and draws.
 */
import { findLinks, isInlineRoll, roll as rollFormula } from 'dice-parsers';
import { t } from './i18n.ts';
import { rollText } from './messages.ts';
import type { SelectableNotation } from './notation.ts';
import type { Defaults } from 'dice-parsers';

export interface TableRoll {
  /** Link target of the note, without heading or block id; empty for this note. */
  note: string;
  /** `#Heading` or `#^block-id`; null takes the first table of the note. */
  section: { kind: 'heading' | 'block'; name: string } | null;
  /** `|2`: show only this column of the row (1-based). `|Damage`: the column with this header. null shows the whole row. */
  column: number | string | null;
  /** `3d[[Note^id]]`: how many rows to pick, each on its own; absent for one. */
  rows?: number;
}

/** The rows to pick, the note, `#`, `#^` or `^`, the heading or block id, what is after the `|` inside the link, and what is after the link. */
const TABLE_CODE = /^dice:\s*(?:(\d*)\s*([dD]?)\s*)\[\[([^\]|#^]*)(?:(#\^?|\^)([^\]|]+))?(?:\|([^\]]*))?\]\]\s*(?:\|([^|]*))?$/;

/**
 * What can follow the `|` of a table and is not the name of a column: the flags of a roll, and the table rollers of
 * Dice Roller that are not read here (`|xy`, `|lookup=2d20`). Lower case only, as there, so `|Dice` is a column.
 */
const NOT_A_COLUMN = /^(?:(?:no)?(?:dice|render|form|paren|round|signed)|avg|none|ceil|floor|roll20|diceroller|xy|lookup=.*|text\(.*\))$/;

/** What is written inside the link of a table, before the `|`: the note, and the heading or block id. */
const TARGET = /^([^\]|#^]*)(?:(#\^?|\^)([^\]|]+))?$/;

/** The section a link names. A block id can come without the `#`, as Dice Roller writes it: `[[Note^id]]`. */
function sectionOf(mark: string | undefined, name: string | undefined): TableRoll['section'] {
  if (mark === undefined || name === undefined) return null;
  return { kind: mark === '#' ? 'heading' : 'block', name: name.trim() };
}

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

/** A column written as a whole number of 1 or more; null for anything else. */
function columnOf(text: string | undefined): number | null {
  if (text === undefined || !/^\d+$/.test(text.trim())) return null;
  const column = Number(text);
  return column >= 1 ? column : null;
}

/** Null when the code is not a table roller. `selected` is the notation of a code without a marker: only the Roll20 one has inline rolls. */
export function parseTableRoll(code: string, selected: SelectableNotation = 'roll20'): TableRoll | null {
  const m = code.match(TABLE_CODE);
  if (!m) return null;
  const [, count, d, note, mark, name, inside, after] = m;
  const section = sectionOf(mark, name);
  // `[[2d6]]` and `[[5+3]]` are rolls of the formula, and only what has no `#` or `|`, inside or after the link, can be one.
  if (selected === 'roll20' && !section && inside === undefined && after === undefined && isInlineRoll(note)) return null;
  // Without a block id, Dice Roller reads these as rollers of sections (`3d[[Note]]`, `[[Note]]|line`), which stay code.
  const block = section?.kind === 'block';
  const many = count !== '' || d !== '';
  const rows = count === '' ? 1 : Number(count);
  if (many && (!block || rows < 1)) return null;
  let column: TableRoll['column'] = columnOf(inside);
  if (after !== undefined) {
    const written = after.trim();
    // The column after the link wins over the one inside it, which only counts when it is a whole number.
    column = columnOf(written) ?? (block && written !== '' && !/^\d+$/.test(written) && !NOT_A_COLUMN.test(written) ? written : null);
    if (column === null) return null;
  }
  const table: TableRoll = { note: note.trim(), section, column };
  if (rows > 1) table.rows = rows;
  return table;
}

/** Is the formula `3[[Note^id]]`, the rows of a table? With a `d`, or without a number, it is a table link like any other. */
export function isRowsOfTable(formula: string): boolean {
  return /^\d+\s*\[\[[^\]|#^]*#?\^[^\]]+\]\]$/.test(formula);
}

/** The note and the section a `[[...]]` of a formula points at, from what is written before its `|`; null when it names neither. */
export function parseTarget(target: string): { note: string; section: TableRoll['section'] } | null {
  const m = target.match(TARGET);
  if (!m) return null;
  const note = m[1].trim();
  const section = sectionOf(m[2], m[3]);
  return note === '' && section === null ? null : { note, section };
}

export interface Table {
  header: string[];
  rows: string[][];
  /**
   * What picks the row, from the first header, with the rows' ranges: a die (`d6`, `d100`), or the formula of a lookup
   * table of Dice Roller (`dice: 2d6`). null when rows are equally likely.
   */
  die: { roll: number | string; ranges: Array<[number, number]> } | null;
}

export const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cell = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      cell += '|';
      i++;
    } else if (s[i] === '|') {
      cells.push(cell.trim());
      cell = '';
    } else cell += s[i];
  }
  cells.push(cell.trim());
  return cells;
}

interface Found {
  lines: string[];
  id: string | null;
  /** Index of the heading above the table, for heading lookups. */
  line: number;
}

function tablesIn(lines: string[], from: number, to: number): Found[] {
  const found: Found[] = [];
  let fence: string | null = null;
  for (let i = from; i < to; i++) {
    const fenceMatch = lines[i].match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      fence = fence === null ? fenceMatch[1][0] : fenceMatch[1][0] === fence ? null : fence;
      continue;
    }
    if (fence !== null || !lines[i].includes('|') || i + 1 >= to || !SEPARATOR.test(lines[i + 1]) || !lines[i + 1].includes('-')) continue;
    let end = i + 2;
    while (end < to && lines[end].trim() !== '' && lines[end].includes('|')) end++;
    let id: string | null = null;
    const trailing = lines[end - 1].match(/\s\^([\w-]+)\s*$/);
    if (trailing) id = trailing[1];
    else {
      let next = end;
      while (next < to && lines[next].trim() === '') next++;
      const own = next < to ? lines[next].match(/^\s*\^([\w-]+)\s*$/) : null;
      if (own) id = own[1];
    }
    found.push({ lines: lines.slice(i, end), id, line: i });
    i = end - 1;
  }
  return found;
}

/** The first header of a lookup table of Dice Roller, with or without the backticks: `dice: 1d20`. */
const LOOKUP = /^`?\s*dice:\s*([^`]+?)\s*`?$/i;

/** The range of a row of a lookup table: `5`, `1-2`, `13,14`, `01–50`. A text without a number covers nothing. */
function lookupRange(text: string): [number, number] {
  const r = text.match(/(\d+)(?:\D+(\d+))?/);
  return r ? [Number(r[1]), Number(r[2] ?? r[1])] : [NaN, NaN];
}

function build(lines: string[]): Table | null {
  const clean = lines.map((l) => l.replace(/\s\^[\w-]+\s*$/, ''));
  const header = splitRow(clean[0]);
  const rows = clean.slice(2).map(splitRow);
  if (header.length === 0 || rows.length === 0) return null;
  let die: Table['die'] = null;
  const faces = header[0].match(/^d(\d+)$/i);
  if (faces) {
    const ranges: Array<[number, number]> = [];
    for (const row of rows) {
      const r = row[0].match(/^(\d+)\s*(?:[-–—]\s*(\d+))?$/);
      if (!r) break;
      ranges.push([Number(r[1]), Number(r[2] ?? r[1])]);
    }
    if (ranges.length === rows.length) die = { roll: Number(faces[1]), ranges };
  }
  const lookup = header[0].match(LOOKUP);
  if (lookup) die = { roll: lookup[1], ranges: rows.map((row) => lookupRange(row[0])) };
  return { header, rows, die };
}

/** The table a code points at in the note's text, or null (heading, block or table missing). */
export function findTable(text: string, section: TableRoll['section']): Table | null {
  const lines = text.split('\n');
  let from = 0;
  let to = lines.length;
  if (section?.kind === 'heading') {
    const want = section.name.toLowerCase();
    let level = 0;
    let fence = false;
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
      const h = fence ? null : lines[i].match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (!h) continue;
      if (level === 0) {
        if (h[2].trim().toLowerCase() === want) {
          level = h[1].length;
          from = i + 1;
        }
      } else if (h[1].length <= level) {
        to = i;
        break;
      }
    }
    if (level === 0) return null;
  }
  const tables = tablesIn(lines, from, to);
  // Obsidian does not tell the case of a block id.
  const hit = section?.kind === 'block' ? tables.find((t) => t.id?.toLowerCase() === section.name.toLowerCase()) : tables[0];
  return hit ? build(hit.lines) : null;
}

export interface Pick {
  /** The die rolled, when the table has a die column. */
  roll: number | null;
  /** The cells to show: the row without its die column, or the one column asked for. */
  cells: string[];
}

/** What the die of a table, or the formula of a lookup table, gives. An error string when the formula cannot be rolled. */
function rollDie(die: number | string, random: () => number, defaults?: Defaults): number | string {
  if (typeof die === 'number') return Math.floor(random() * die) + 1;
  const rolled = rollText(rollFormula(die, { notation: 'diceroller', random, defaults }));
  if ('error' in rolled) return rolled.error;
  const { value } = rolled.outcome;
  return value.kind === 'number' ? value.value : t('error.notNumber');
}

/** The position of the column with this header, among the ones that are shown: the same text, or else the same but for the case. -1 when there is none. */
function columnNamed(table: Table, name: string): number {
  const header = table.die ? table.header.slice(1) : table.header;
  const exact = header.indexOf(name);
  return exact >= 0 ? exact : header.findIndex((text) => text.toLowerCase() === name.toLowerCase());
}

/**
 * Picks a row; `random` returns [0, 1). An error string when no row covers the roll or the column is missing. A
 * column asked for by its name skips the rows where it is empty, as in Dice Roller, unless a die picks the row.
 * `defaults` are the count and faces of a die the formula of a lookup table leaves out.
 */
export function pickRow(table: Table, column: number | string | null, random: () => number, defaults?: Defaults): Pick | string {
  if (typeof column === 'string') {
    const at = columnNamed(table, column);
    if (at < 0) return t('table.noColumn', { column });
    if (table.die) return pickRow(table, at + 1, random, defaults);
    const filled = table.rows.filter((row) => (row[at] ?? '') !== '');
    return filled.length === 0 ? t('table.noColumn', { column }) : pickRow({ ...table, rows: filled }, at + 1, random, defaults);
  }
  let index: number;
  let roll: number | null = null;
  if (table.die) {
    const rolled = rollDie(table.die.roll, random, defaults);
    if (typeof rolled === 'string') return rolled;
    roll = rolled;
    index = table.die.ranges.findIndex(([lo, hi]) => roll! >= lo && roll! <= hi);
    if (index < 0) return t('table.noRow', { roll });
  } else index = Math.min(table.rows.length - 1, Math.floor(random() * table.rows.length));
  const cells = table.die ? table.rows[index].slice(1) : table.rows[index];
  if (column === null) return { roll, cells };
  if (column > cells.length) return t('table.noColumn', { column });
  return { roll, cells: [cells[column - 1]] };
}
