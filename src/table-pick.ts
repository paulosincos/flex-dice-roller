/** Which row of a table is picked, by its die or by chance. Pure. */
import { tryRoll } from 'diceglot';
import type { DicerollerDefaults } from 'diceglot';
import { notationChoice } from './engine.ts';
import { t } from './i18n.ts';
import { rollText } from './messages.ts';
import type { PickedBy } from './picks.ts';
import { covers } from './ranges.ts';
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
function rollDie({ roll }: TableDie, random: () => number, defaults?: DicerollerDefaults): number | string {
  if (typeof roll === 'number') return below(roll, random) + 1;
  const rolled = rollText(tryRoll(roll, { notation: notationChoice('obsidiandiceroller', defaults), random, detail: 'none' }));
  if ('error' in rolled) return rolled.error;
  const { value } = rolled.outcome;
  return value.kind === 'number' ? value.value : t('error.notNumber');
}

/** What is wrong with a table, for a person to read. */
export function warningOf({ problem }: TableDie): string | null {
  if (!problem) return null;
  return 'cell' in problem ? t('table.badCell', { cell: problem.cell }) : t('table.overlap', { value: problem.value });
}

/**
 * Picks a row of a table, or gives a text with the error. `column` is a number from 1, a header, or null for all of them;
 * `defaults` are the ones of the Dice Roller notation, for the formula of a lookup table.
 */
export function drawRow(table: NoteTable, column: number | string | null, random: () => number, defaults?: DicerollerDefaults): Drawn | string {
  const { headers, rows, die } = table;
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
