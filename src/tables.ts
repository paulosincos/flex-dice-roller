/**
 * Tables of the vault inside a formula (`1d6+[[Arms#Damage]]`), and the rolls that
 * wait for a note to be read. Pure, so it runs under plain Node: nothing here
 * knows Obsidian. `main.ts` gives the function that reads a note, and draws.
 *
 * The dice engine is synchronous and reading a note is not, so a roll goes in
 * two steps. The engine rolls; if it finds a table that is not read yet, it stops
 * with `tableNotLoaded`. The table is read, and the roll runs again with the same
 * random numbers (`recorder`), so waiting does not change the result. A formula
 * without a table never waits: it is rolled once, and the result is given as it is.
 */
import { random as randoms } from 'diceglot';
import type { DicerollerDefaults, Outcome, TableCell, TableSource, TryRollResult } from 'diceglot';
import { t } from './i18n.ts';
import { codesOf } from './note-codes.ts';
import { rollText } from './messages.ts';
import { flagProblem, readRollCode } from './roll-code.ts';
import type { MarkedNotation, NotationName, SelectableNotation } from './notation.ts';
import { listRows, pickPart } from './pick.ts';
import type { NoteParts } from './pick.ts';
import { keepPicks } from './picks.ts';
import type { PickedCell, TablePick } from './picks.ts';
import { readTarget } from './table-code.ts';
import type { TableCode } from './table-code.ts';
import { drawRow, rollCount, warningOf } from './table-pick.ts';
import type { Drawn } from './table-pick.ts';
import { columnCalled, tableIn } from './table-read.ts';
import type { NoteTable } from './table-read.ts';

/** The most tables one roll may read. A table that leads to another one counts for both. */
export const MAX_TABLES = 20;

/** A value that may still be on its way. */
export type Maybe<T> = T | Promise<T>;

export function isPromise<T>(value: Maybe<T>): value is Promise<T> {
  return value instanceof Promise;
}

/** Applies `then` to a value. One that is here is not delayed: only a value on its way gives a `Promise`. */
export function after<T, U>(value: Maybe<T>, then: (value: T) => Maybe<U>): Maybe<U> {
  return isPromise(value) ? value.then(then) : then(value);
}

/** All the values, together: a plain list when every one is here. */
export function all<T>(values: Maybe<T>[]): Maybe<T[]> {
  return values.some(isPromise) ? Promise.all(values) : (values as T[]);
}

/** Random numbers that remember what they gave, so a roll can run again and get the same ones. */
export interface Recorder {
  random: () => number;
  /** The next call of `random` gives the first number again, then the following ones. Past the last, new numbers. */
  rewind: () => void;
}

export function recorder(source: () => number = Math.random): Recorder {
  const drawn: number[] = [];
  let at = 0;
  return {
    random: () => {
      if (at === drawn.length) drawn.push(source());
      return drawn[at++];
    },
    rewind: () => {
      at = 0;
    },
  };
}

/** What a roll gives to the program that draws it. */
export type Settled = { outcome: Outcome } | { error: string };

/** One run of the engine, with the random numbers and the tables the roll has so far. */
export interface Attempt {
  random: () => number;
  table: (target: string) => TableSource | { error: string } | undefined;
}

/** What `rollWithTables` needs to read a table by what is written inside its link. */
export type LoadTable = (target: string) => Promise<TableSource | { error: string }>;

/** The table a failed roll is waiting for, or null when the failure (or the success) is something else. */
function missing(result: TryRollResult): string | null {
  return !result.ok && result.error.code === 'tableNotLoaded' ? result.error.vars.target : null;
}

/** The text of something thrown, for an error shown to the user. */
export function reason(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Rolls with `run`, reading the tables it asks for. A roll that needs none gives its
 * result at once; one that does gives a `Promise` that settles when the tables are
 * read. It never rejects: whatever goes wrong is an `{ error }`, with the text of the user's language.
 */
export function rollWithTables(run: (attempt: Attempt) => TryRollResult, load: LoadTable, source: () => number = Math.random): Maybe<Settled> {
  const random = recorder(source);
  const loaded = new Map<string, TableSource | { error: string }>();
  /** The rows of the last run. */
  let picks: TablePick[] = [];
  const watched = (target: string): ReturnType<Attempt['table']> => {
    const table = loaded.get(target);
    if (!table || 'error' in table) return table;
    return {
      pick: (draw, column) => {
        const cell: PickedCell | { error: string } = table.pick(draw, column);
        if ('picked' in cell && cell.picked) {
          const { by, roll } = cell.picked;
          picks.push({ by, table: target, ...(roll === null ? {} : { rolls: [roll] }) });
        }
        return cell;
      },
    };
  };
  const once = (): TryRollResult => {
    random.rewind();
    picks = [];
    const result = run({ random: random.random, table: watched });
    if (result.ok) keepPicks(result, picks);
    return result;
  };
  const first = once();
  if (missing(first) === null) return rollText(first);

  const more = async (): Promise<Settled> => {
    let current = first;
    for (;;) {
      const target = missing(current);
      // A table that is read cannot be missing: a roll that says so anyway is not waited for again.
      if (target === null || loaded.has(target)) return rollText(current);
      if (loaded.size >= MAX_TABLES) return { error: t('error.tooManyTables', { max: MAX_TABLES }) };
      try {
        loaded.set(target, await load(target));
        current = once();
      } catch (e) {
        return { error: reason(e) };
      }
    }
  };
  return more();
}

/** Which of the rolls of one place on their way may be drawn: the newest, and none once the place is gone. */
export class Turn {
  private last = 0;
  private gone = false;

  /** Starts a roll. The ones started before it are no longer current. */
  next(): number {
    return ++this.last;
  }

  /** May the roll `id` still be drawn? */
  isCurrent(id: number): boolean {
    return !this.gone && id === this.last;
  }

  /** The place is gone (redrawn, closed, unloaded): nothing on its way is current. */
  stop(): void {
    this.gone = true;
  }
}

/** What the program gives to read the vault. */
export interface TableHost {
  /** The text of the note `link` names, seen from the note `source`; an empty link is `source` itself. Null when there is no such note. May throw. */
  readNote: (link: string, source: string) => Promise<string | null>;
  /** The same note with its blocks and its lists, as Obsidian has them. Only asked for when a link picks no row. */
  readParts?: (link: string, source: string) => Promise<NoteParts | null>;
  /** The notes with a tag, or with one below it, as links from the note `source`, which is not one of them. */
  tagged?: (tag: string, source: string) => string[];
  /** The notation that reads the formula of a cell (`marker` is the one it names, if any), as it would read it in the note. */
  reading: (formula: string, marker: MarkedNotation | null) => NotationName;
  /** The notation of a code without a marker, which says whether `[[2d6]]` in a cell is a roll; the Roll20 one when left out. */
  selected?: SelectableNotation;
  /** The count and faces of a die the formula of a lookup table leaves out. */
  defaults?: DicerollerDefaults;
  /** Told what is wrong with the ranges of a table that is read for a formula. */
  warn?: (warning: string) => void;
}

/** Where a table is: the note (empty for the one the roll is in) and the heading or block in it. */
export type TableLink = Pick<TableCode, 'note' | 'section'>;

/** What reads the vault for a link. */
export type PickHost = Pick<TableHost, 'readNote' | 'readParts' | 'tagged'>;

/** The text of the note of a link, or the error a user reads. */
async function readText(link: TableLink, source: string, { readNote }: PickHost): Promise<string | { error: string }> {
  // Without a note, `[[#Heading]]` points nowhere.
  if (link.note === '' && source === '') return { error: t('error.noTables') };
  let text: string | null;
  try {
    text = await readNote(link.note, source);
  } catch {
    text = null;
  }
  return text ?? { error: t('table.noNote', { name: link.note || source }) };
}

const noTable = (link: TableLink) => ({ error: link.section ? t('table.noTableAt', { name: link.section.name }) : t('table.noTable') });

async function partsOf(link: string, source: string, { readParts }: PickHost): Promise<NoteParts | null> {
  try {
    return (await readParts?.(link, source)) ?? null;
  } catch {
    return null;
  }
}

/**
 * The table of a link, read from the note `source` sees: the table, or the first list as a table of one column, or the
 * error a user reads (the note, the heading or the table is not there).
 */
export async function loadTable(link: TableLink, source: string, host: PickHost): Promise<NoteTable | { error: string }> {
  const text = await readText(link, source, host);
  if (typeof text !== 'string') return text;
  const found = tableIn(text, link.section);
  if (found) return found;
  const parts = await partsOf(link.note, source, host);
  const rows = parts && listRows(parts, link.section);
  return rows ? { headers: [''], rows, die: null, list: true } : noTable(link);
}

/**
 * What a cell is for a formula: a cell that is only an inline code of a roll (`` `dice: 2d6` ``) is that formula,
 * with the notation that reads it; any other cell is its text, and the engine decides what it is worth.
 */
export function cellOf(text: string, reading: TableHost['reading'], selected?: SelectableNotation): TableCell | { error: string } {
  const cell = text.trim();
  const [found] = codesOf(cell);
  if (found && found.start === 0 && found.end === cell.length) {
    const roll = readRollCode(found.code, selected);
    if (roll) {
      const problem = flagProblem(roll);
      if (problem !== null || roll.notation === 'conflict') return { error: problem ?? '' };
      return { text: cell, formula: { formula: roll.formula, notation: reading(roll.formula, roll.notation) } };
    }
  }
  return { text: cell };
}

/**
 * The random numbers of the dice in a header, all from one number of the engine. The engine wants each pick to use only
 * one, or else it cannot keep the row when the roll is edited.
 */
function fromOne(draw: () => number): () => number {
  const source = randoms.seeded(String(draw()));
  return () => source.next();
}

/** A table for the engine: a row is picked, and its cell is the column asked for, or the first. */
export function sourceOf(table: NoteTable, reading: TableHost['reading'], options: Pick<TableHost, 'selected' | 'defaults'> = {}): TableSource {
  return {
    pick: (random, column) => {
      const picked = drawRow(table, column ?? 1, typeof table.die?.roll === 'string' ? fromOne(random) : random, options.defaults);
      if (typeof picked === 'string') return { error: picked };
      // There is nothing to put in the formula.
      if (picked.none) return { error: t('table.uncovered', { roll: picked.roll ?? '' }) };
      const cell = cellOf(picked.cells[0], reading, options.selected);
      return 'error' in cell || !picked.by ? cell : ({ ...cell, picked: { by: picked.by, roll: picked.roll } } satisfies PickedCell);
    },
  };
}

/** The table the engine asked for by what is inside the link of the formula, read from the note `source` sees. */
export async function loadSource(target: string, source: string, host: TableHost): Promise<TableSource | { error: string }> {
  const link = readTarget(target);
  if (!link) return { error: t('error.tableShape', { target }) };
  const table = await loadTable(link, source, host);
  if ('error' in table) return table;
  const warning = table.die && warningOf(table.die);
  if (warning !== null) host.warn?.(warning);
  return sourceOf(table, host.reading, host);
}

/** The most rows a table roller gives, as many as the results of a formula. */
export const MAX_ROWS = 100;

/** Nothing to pick: what was asked for, and where. */
const nothing = ({ want, note, section }: TableCode, source: string) => {
  const name = section?.name ?? (note || source.replace(/\.md$/, ''));
  return { error: want ? t('pick.noKind', { kind: want, name }) : t('pick.none', { name }) };
};

/** A part of each note with a tag, or of one of them, or the link to one. */
async function pickTagged(roll: TableCode, tag: string, source: string, host: PickHost, random: () => number, defaults?: DicerollerDefaults): Promise<Drawn[] | { error: string }> {
  const links = host.tagged?.(tag, source) ?? [];
  if (links.length === 0) return { error: t('pick.noTag', { tag }) };
  const take = () => links.splice(Math.min(links.length - 1, Math.floor(random() * links.length)), 1)[0];
  if (roll.of === 'link') {
    const link = take();
    return [{ roll: null, cells: [`[[${link}]]`], from: link }];
  }
  if (roll.of !== 'one' && links.length > MAX_ROWS) return { error: t('pick.tooMany', { tag, count: links.length, max: MAX_ROWS }) };
  const part = async (link: string) => {
    const parts = await partsOf(link, source, host);
    // A note with a tag is a text, and its tables come only when they are asked for.
    if (parts && roll.want === 'table') {
      const table = tableIn(parts.text, null);
      const row = table && drawRow(table, null, random, defaults);
      return row && typeof row !== 'string' ? { ...row, from: link, cite: true as const } : null;
    }
    return parts && pickPart(parts, { section: null, want: roll.want ?? 'block' }, random, null, true);
  };
  if (roll.of === 'one') {
    // A note with nothing to pick gives its place to another one.
    while (links.length > 0) {
      const row = await part(take());
      if (row) return [row];
    }
  } else {
    const rows = (await Promise.all(links.map(part))).filter((row): row is Drawn => row !== null);
    if (rows.length > 0) return rows;
  }
  return { error: t(roll.want ? 'pick.noKind' : 'pick.none', { kind: roll.want ?? '', name: `#${tag}` }) };
}

/**
 * A link alone in a note (`dice: [[Arms#Damage]]`): the row of a table, or the item of a list, or the block; the ones of
 * `3d[[Arms^id]]`; what a tag gives; or the error. The same one may come more than once. `own` is the formula of the roll, whose block is not
 * picked.
 */
export async function pickAlone(roll: TableCode, source: string, host: PickHost, random: () => number, defaults?: DicerollerDefaults, own: string | null = null): Promise<Drawn[] | { error: string }> {
  if (roll.tag !== undefined) return pickTagged(roll, roll.tag, source, host, random, defaults);
  const text = await readText(roll, source, host);
  if (typeof text !== 'string') return text;
  const formula = typeof roll.rows === 'string' ? roll.rows : null;
  const count = typeof roll.rows === 'string' ? rollCount(roll.rows, random) : (roll.rows ?? 1);
  if (typeof count === 'string') return { error: count };
  if (count > MAX_ROWS) return { error: t('error.tooManyResults', { max: MAX_ROWS }) };
  const said = formula === null ? {} : { count: { formula, total: count } };
  // Dice such as `1d4-2` can ask for none, and the result says so.
  if (count < 1) return [{ roll: count, cells: [t('table.noRow')], none: true, ...said }];
  const found = await pickRows(roll, count, text, source, host, random, defaults, own);
  return 'error' in found ? found : found.map((row, i) => (i === 0 ? { ...row, ...said } : row));
}

async function pickRows(roll: TableCode, count: number, text: string, source: string, host: PickHost, random: () => number, defaults: DicerollerDefaults | undefined, own: string | null): Promise<Drawn[] | { error: string }> {
  const { want, column } = roll;
  const rows: Drawn[] = [];
  // After a block id, `|list` is first the name of a column.
  const named = want !== undefined && typeof column === 'string';
  const table = want === undefined || want === 'table' || named ? tableIn(text, roll.section, roll.lookup) : null;
  const has = table !== null && named && columnCalled(table, column) >= 0;
  if (table && (!named || has || want === 'table')) {
    for (let i = 0; i < count; i++) {
      const picked = drawRow(table, named && !has ? null : column, random, defaults, roll.cell);
      if (typeof picked === 'string') return { error: picked };
      rows.push(picked);
    }
    return rows;
  }
  // A column is only of a table.
  if (want === 'table' || roll.lookup !== undefined || (want === undefined && column !== null)) return noTable(roll);
  const parts = await partsOf(roll.note, source, host);
  if (!parts) return want === undefined ? noTable(roll) : nothing(roll, source);
  for (let i = 0; i < count; i++) {
    const row = pickPart(parts, roll, random, parts.path === source ? own : null);
    if (!row) return nothing(roll, source);
    rows.push(row);
  }
  return rows;
}
