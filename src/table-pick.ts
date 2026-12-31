/** Which row of a table is picked, by its die or by chance. Pure. */
import { tryRoll } from 'diceglot';
import type { DicerollerDefaults } from 'diceglot';
import { notationChoice, realHint } from './engine.ts';
import { t } from './i18n.ts';
import { rollText } from './messages.ts';
import type { PickedBy } from './picks.ts';
import { covers } from './ranges.ts';
import { headerFormula } from './table-formula.ts';
import { columnCalled } from './table-read.ts';
import type { NoteTable, TableDie } from './table-read.ts';

/** What was picked from a note. */
export interface Drawn {
  /** The number that picked the row; null when it was only chance. */
  roll: number | null;
  /** How the row of a table was picked. */
  by?: PickedBy;
  /** Its texts: the cells of a row, or only the one of the column. */
  cells: string[];
  /** No row covers the number, and `cells` says so. */
  none?: true;
  /** What is wrong with the table. */
  warning?: string;
  /** The formula that said how many were picked, and its total. Only the first one has it. */
  count?: { formula: string; total: number };
  /** A link to where a text came from, when it is not a row. */
  from?: string;
  /** It is a text of several lines, or one with a shape of its own. */
  box?: true;
  /** The link shows with it. */
  cite?: true;
}

/** A whole number from 0 up to, but not including, `count`. */
const below = (count: number, random: () => number): number => Math.min(count - 1, Math.floor(random() * count));

/** The number of the die or of the formula, or a text with the error. */
function rollDie({ roll }: Pick<TableDie, 'roll'>, random: () => number, defaults?: DicerollerDefaults): number | string {
  if (typeof roll === 'number') return below(roll, random) + 1;
  const rolled = rollText(realHint(tryRoll(roll, { notation: notationChoice('obsidiandiceroller', defaults), random, detail: 'none' }), roll));
  if ('error' in rolled) return rolled.error;
  const { value } = rolled.outcome;
  return value.kind === 'number' ? value.value : t('error.notNumber');
}

/** How many rows a formula asks for, or a text with the error. */
export function rollCount(formula: string, random: () => number): number | string {
  return rollDie({ roll: headerFormula(formula) ?? formula }, random);
}

/** Any cell with a text, but not of the first column, which says what each row is. The one of the die is already out. */
function drawCell({ rows, die }: NoteTable, random: () => number): Drawn | null {
  const cells = rows.flatMap((row) => row.slice(die ? 0 : 1)).filter((cell) => cell !== '');
  return cells.length === 0 ? null : { roll: null, by: 'cell', cells: [cells[below(cells.length, random)]] };
}

/** What is wrong with a table, for a person to read. */
export function warningOf({ problem }: TableDie): string | null {
  if (!problem) return null;
  return 'cell' in problem ? t('table.badCell', { cell: problem.cell }) : t('table.overlap', { value: problem.value });
}

/**
 * Picks a row of a table, or gives a text with the error. `column` is a number from 1, a header, or null for all of them;
 * `defaults` are the ones of the Dice Roller notation, for the formula of a lookup table. With `cell`, any cell is picked
 * when no column has that name; a lookup table picks with its formula all the same, as in Dice Roller.
 */
export function drawRow(table: NoteTable, asked: number | string | null, random: () => number, defaults?: DicerollerDefaults, cell = false): Drawn | string {
  const { headers, rows, die } = table;
  const anyCell = cell && typeof asked === 'string' && columnCalled(table, asked) < 0;
  if (anyCell && !die?.lookup) return drawCell(table, random) ?? t('table.noCells');
  const column = anyCell ? null : asked;
  const place = typeof column === 'string' ? columnCalled(table, column) : (column ?? 1) - 1;
  if (column !== null && (place < 0 || place >= headers.length)) return t('table.noColumn', { column });
  const cellsOf = (row: readonly string[]): string[] => (column === null ? headers.map((_, i) => row[i] ?? '') : [row[place] ?? '']);

  if (!die) {
    const from = typeof column === 'string' ? rows.filter((row) => cellsOf(row)[0] !== '') : rows;
    // A column with nothing in it is as one that is not there.
    return from.length === 0 ? t('table.noColumn', { column: column ?? 1 }) : { roll: null, ...(table.list ? {} : { by: 'row' as const }), cells: cellsOf(from[below(from.length, random)]) };
  }
  const roll = rollDie(die, random, defaults);
  if (typeof roll === 'string') return roll;
  const at = die.ranges.findIndex((ranges) => covers(ranges, roll));
  const warning = warningOf(die);
  return {
    roll,
    by: { formula: die.written },
    ...(at < 0 ? { cells: [t('table.noRow')], none: true as const } : { cells: cellsOf(rows[at]) }),
    ...(warning === null ? {} : { warning }),
  };
}
