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
import type { Defaults, Notation, Outcome, RollResult, SelectableNotation, TableCell, TableSource } from 'dice-parsers';
import { t } from './i18n.ts';
import { findInlineCode, parseInline } from './inline.ts';
import { rollText } from './messages.ts';
import { findTable, parseTarget, pickRow } from './table.ts';
import type { Pick as Row, Table, TableRoll } from './table.ts';

/** The most tables one roll may read. A table that leads to another one counts for both. */
export const MAX_TABLES = 20;

/** A value that may still be on its way. */
export type Maybe<T> = T | Promise<T>;

export function isPromise<T>(value: Maybe<T>): value is Promise<T> {
  return value instanceof Promise;
}

/** Applies `then` to a value. One that is here is not delayed: only a value on its way gives a `Promise`. */
export function after<T, U>(value: Maybe<T>, then: (value: T) => U): Maybe<U> {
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
function missing(result: RollResult): string | null {
  return 'error' in result && result.error.code === 'tableNotLoaded' ? result.error.vars.target : null;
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
export function rollWithTables(run: (attempt: Attempt) => RollResult, load: LoadTable, source: () => number = Math.random): Maybe<Settled> {
  const random = recorder(source);
  const loaded = new Map<string, TableSource | { error: string }>();
  const once = (): RollResult => {
    random.rewind();
    return run({ random: random.random, table: (target) => loaded.get(target) });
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
  /** The notation that reads the formula of a cell (`marker` is the one it names, if any), as it would read it in the note. */
  reading: (formula: string, marker: SelectableNotation | null) => Notation;
  /** The notation of a code without a marker, which says whether `[[2d6]]` in a cell is a roll; the Roll20 one when left out. */
  selected?: SelectableNotation;
  /** The count and faces of a die the formula of a lookup table leaves out. */
  defaults?: Defaults;
}

/** Where a table is: the note (empty for the one the roll is in) and the heading or block in it. */
export type TableLink = Pick<TableRoll, 'note' | 'section'>;

/**
 * The table of a link, read from the note `source` sees: the table, or the error a user reads
 * (the note, the heading or the table is not there).
 */
export async function loadTable(link: TableLink, source: string, readNote: TableHost['readNote']): Promise<Table | { error: string }> {
  // Without a note, `[[#Heading]]` points nowhere.
  if (link.note === '' && source === '') return { error: t('error.noTables') };
  let text: string | null;
  try {
    text = await readNote(link.note, source);
  } catch {
    text = null;
  }
  if (text === null) return { error: t('table.noNote', { name: link.note || source }) };
  const found = findTable(text, link.section);
  if (found) return found;
  return { error: link.section ? t('table.noTableAt', { name: link.section.name }) : t('table.noTable') };
}

/**
 * What a cell is for a formula: a cell that is only an inline code of a roll (`` `dice: 2d6` ``) is that formula,
 * with the notation that reads it; any other cell is its text, and the engine decides what it is worth.
 */
export function cellOf(text: string, reading: TableHost['reading'], selected?: SelectableNotation): TableCell | { error: string } {
  const cell = text.trim();
  const spans = findInlineCode(cell);
  if (spans.length === 1 && spans[0].from === 0 && spans[0].to === cell.length) {
    const roll = parseInline(spans[0].content, selected);
    if (roll) {
      if (roll.notation === 'both') return { error: t('error.bothNotations') };
      return { text: cell, formula: { formula: roll.formula, notation: reading(roll.formula, roll.notation) } };
    }
  }
  return { text: cell };
}

/** A table for the engine: a row is picked, and its cell is the column asked for, or the first. */
export function sourceOf(table: Table, reading: TableHost['reading'], options: Pick<TableHost, 'selected' | 'defaults'> = {}): TableSource {
  return {
    pick: (random, column) => {
      const picked = pickRow(table, column ?? 1, random, options.defaults);
      return typeof picked === 'string' ? { error: picked } : cellOf(picked.cells[0], reading, options.selected);
    },
  };
}

/** The table the engine asked for by what is inside the link of the formula, read from the note `source` sees. */
export async function loadSource(target: string, source: string, host: TableHost): Promise<TableSource | { error: string }> {
  const link = parseTarget(target);
  if (!link) return { error: t('error.tableShape', { target }) };
  const table = await loadTable(link, source, host.readNote);
  return 'error' in table ? table : sourceOf(table, host.reading, host);
}

/** The most rows a table roller gives, as many as the results of a formula. */
export const MAX_ROWS = 100;

/** A table roller alone in a note (`dice: [[Arms#Damage]]`): the row, or the rows of `3d[[Arms^id]]`, or the error. The same row may come more than once. */
export async function pickAlone(roll: TableRoll, source: string, readNote: TableHost['readNote'], random: () => number, defaults?: Defaults): Promise<Row[] | { error: string }> {
  const count = roll.rows ?? 1;
  if (count > MAX_ROWS) return { error: t('error.tooManyResults', { max: MAX_ROWS }) };
  const table = await loadTable(roll, source, readNote);
  if ('error' in table) return table;
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const picked = pickRow(table, roll.column, random, defaults);
    if (typeof picked === 'string') return { error: picked };
    rows.push(picked);
  }
  return rows;
}
