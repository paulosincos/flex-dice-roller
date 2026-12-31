/** The Markdown tables of a note, and the die that picks their rows. Pure. */
import { fenceReader } from './fence.ts';
import { sectionUnder, unquoted } from './headings.ts';
import { overlap, readRanges } from './ranges.ts';
import type { Range } from './ranges.ts';
import type { Section } from './table-code.ts';
import { headerFormula } from './table-formula.ts';
import { lowerDice } from './text-flags.ts';

/** What picks a row, from the first column. */
export interface TableDie {
  /** The faces of a die, or a formula. */
  roll: number | string;
  /** The die or the formula as the header has it, to be shown. */
  written: string;
  /** It is the one of a lookup table of Dice Roller, and not only a header with dice. */
  lookup?: true;
  /** The numbers of each row; none when its cell cannot be read. */
  ranges: Range[][];
  /** The first cell that cannot be read, or else a number that two rows cover. */
  problem: { cell: string } | { value: number } | null;
}

export interface NoteTable {
  /** Without the column of the die. */
  headers: string[];
  /** The cells below the headers. A row can have fewer: the others are empty. */
  rows: string[][];
  /** Null when each row has the same chance. */
  die: TableDie | null;
  /** It is a list, with an item in each row. */
  list?: true;
}

/** The cells of a line, where a `\|` is still written so. */
function splitCells(line: string): string[] {
  const text = line.trim();
  const cells: string[] = [];
  let from = text.startsWith('|') ? 1 : 0;
  for (let at = text.indexOf('|', from); at >= 0; at = text.indexOf('|', at + 1)) {
    if (text[at - 1] === '\\') continue;
    cells.push(text.slice(from, at).trim());
    from = at + 1;
  }
  // After a pipe at the end there is no other cell.
  if (from < text.length || cells.length === 0) cells.push(text.slice(from).trim());
  return cells;
}

const readCells = (line: string): string[] => splitCells(line).map((cell) => cell.replace(/\\\|/g, '|'));

/** Is it the line below the headers, such as `| --- | :-: |`? */
export function isSeparator(line: string): boolean {
  return splitCells(line).every((cell) => /^:?-+:?$/.test(cell));
}

/** The lines without the marks of their quotes, and null for the ones of a code block. */
function readableLines(lines: readonly string[]): (string | null)[] {
  const fenced = fenceReader();
  // A block of code inside a quote ends with the quote.
  let inQuote: ReturnType<typeof fenceReader> | null = null;
  return lines.map((line) => {
    const code = fenced(line);
    const text = unquoted(line);
    if (code || text === line) {
      inQuote = null;
      return code ? null : text;
    }
    inQuote ??= fenceReader();
    return inQuote(text) ? null : text;
  });
}

/** The line after the last row of the table whose headers are in line `at`; -1 when there is no table. */
function endOfTable(lines: readonly (string | null)[], at: number, to: number): number {
  const headers = lines[at];
  const separator = lines[at + 1];
  if (!headers?.includes('|') || !separator || !isSeparator(separator)) return -1;
  if (splitCells(separator).length < splitCells(headers).length) return -1;
  let end = at + 2;
  while (end < to && lines[end]?.includes('|')) end++;
  return end > at + 2 ? end : -1;
}

/** A line without the `^id` at its end, and this id. */
function takeId(line: string): { text: string; id: string | null } {
  const text = line.trimEnd();
  const at = text.lastIndexOf('^');
  const apart = at === 0 || (at > 0 && /[\s|]/.test(text[at - 1]));
  if (!apart || !/^[\w-]+$/.test(text.slice(at + 1))) return { text: line, id: null };
  return { text: text.slice(0, at), id: text.slice(at + 1).toLowerCase() };
}

/** The id that is alone in the first line that is not empty. */
function idBelow(lines: readonly (string | null)[], from: number): string | null {
  let at = from;
  while (at < lines.length && lines[at]?.trim() === '') at++;
  const { text, id } = takeId(lines[at] ?? '');
  return text.trim() === '' ? id : null;
}

/** The faces of `d6`, `1d6` or `d%`; null for anything else, and for a die that cannot be rolled. */
function facesOf(text: string): number | null {
  const written = /^1?d(\d+|%)$/i.exec(text)?.[1];
  const faces = written === '%' ? 100 : Number(written);
  return Number.isSafeInteger(faces) && faces > 0 ? faces : null;
}

/** The formula of `dice: 2d6`, which can be in a code; null for any other header. */
function lookupOf(header: string): string | null {
  const text = lowerDice((/^`(.*)`$/.exec(header)?.[1] ?? header).trim());
  return text.startsWith('dice:') ? text.slice('dice:'.length).trim() || null : null;
}

/** The range of a cell of a lookup table that has words too, such as `2 to 5`. */
function looseRange(cell: string, hundred: boolean): Range[] | null {
  const numbers = cell.match(/\d+/g);
  return numbers && readRanges(`${numbers[0]}-${numbers[1] ?? numbers[0]}`, hundred);
}

/** `asked` is the formula that a code gives in the place of the one of the header: then the first column always has the ranges. */
function readDie(header: string, cells: readonly string[], asked: string | null): TableDie | null {
  const lookup = asked ?? lookupOf(header);
  const faces = facesOf(lookup ?? header);
  const formula = lookup === null && faces === null ? headerFormula(header) : null;
  const roll = lookup ?? faces ?? formula;
  if (roll === null || (asked === null && !cells.some((cell) => /\d/.test(cell)))) return null;

  const written = lookup ?? header;
  // A formula can go below zero, as `1d6-3`.
  const read = cells.map((cell) => readRanges(cell, faces === 100, formula !== null) ?? (lookup === null ? null : looseRange(cell, faces === 100)));
  const ranges = read.map((range) => range ?? []);
  const bad = read.indexOf(null);
  const value = bad < 0 ? overlap(ranges) : null;
  const problem = bad >= 0 ? { cell: cells[bad] } : value === null ? null : { value };
  return { roll, written, ranges, problem, ...(lookup === null ? {} : { lookup: true as const }) };
}

function readTable(headerLine: string, rowLines: readonly string[], asked: string | null): NoteTable {
  const headers = readCells(headerLine);
  const rows = rowLines.map((line) => readCells(line).slice(0, headers.length));
  const die = readDie(headers[0], rows.map(([first]) => first), asked);
  return die ? { headers: headers.slice(1), rows: rows.map((row) => row.slice(1)), die } : { headers, rows, die };
}

/**
 * The table with a block id, or the first one of the section or of the note; null when there is none. `asked` is the
 * formula that picks its rows, in the place of the one of the header.
 */
export function tableIn(note: string, section: Section | null, asked: string | null = null): NoteTable | null {
  const written = note.split(/\r?\n/);
  const range = section?.kind === 'heading' ? sectionUnder(written, section.name) : { from: 0, to: written.length };
  if (!range) return null;
  const wanted = section?.kind === 'block' ? section.name.toLowerCase() : null;
  const lines = readableLines(written);
  for (let at = range.from; at < range.to; at++) {
    const end = endOfTable(lines, at, range.to);
    if (end < 0) continue;
    const last = takeId(lines[end - 1] ?? '');
    if (wanted === null || (last.id ?? idBelow(lines, end)) === wanted) {
      const rows = lines.slice(at + 2, end - 1).map((line) => line ?? '');
      return readTable(lines[at] ?? '', [...rows, last.text], asked);
    }
    at = end - 1;
  }
  return null;
}

/** The place of a header, from 0, as it is written or else with no letter case; -1 when it is not there. */
export function columnCalled(table: Pick<NoteTable, 'headers'>, name: string): number {
  const wanted = name.trim();
  const exact = table.headers.indexOf(wanted);
  return exact >= 0 ? exact : table.headers.findIndex((header) => header.toLowerCase() === wanted.toLowerCase());
}
