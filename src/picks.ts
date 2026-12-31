/** How the rows of the tables of a roll were picked: with the dice of a header, or by row. Pure. */
import type { Outcome, TableCell } from 'diceglot';
import { t } from './i18n.ts';

/** By the total of a formula, or by chance among the rows or among the cells. */
export type PickedBy = { formula: string } | 'row' | 'cell';

/** The rows that were picked from one table in the same way, or the formula that said how many. It is saved in the history. */
export interface TablePick {
  by: PickedBy | { count: string };
  /** What is inside its link, for a table in a formula. */
  table?: string;
  /** The total of the dice for each row, for a table in a formula: a table alone has it before each result. */
  rolls?: number[];
}

/** A cell for the engine, with how its row was picked. */
export interface PickedCell extends TableCell {
  picked?: { by: PickedBy; roll: number | null };
}

/** How many totals of a table are written; the others are a number. */
const SHOWN = 10;

const sameWay = (a: TablePick['by'], b: TablePick['by']): boolean => JSON.stringify(a) === JSON.stringify(b);

function wayOf(by: TablePick['by']): string {
  if (by === 'row') return t('pick.byRow');
  if (by === 'cell') return t('pick.byCell');
  return 'count' in by ? t('pick.count', { formula: by.count }) : t('pick.byDice', { formula: by.formula });
}

/** The picks with the ones of the same table and the same way together, in the order they came. */
export function together(picks: readonly TablePick[]): TablePick[] {
  const out: TablePick[] = [];
  for (const { rolls, ...pick } of picks) {
    const same = out.find((other) => other.table === pick.table && sameWay(other.by, pick.by));
    if (!same) out.push({ ...pick, ...(rolls ? { rolls: [...rolls] } : {}) });
    else if (rolls) same.rolls = [...(same.rolls ?? []), ...rolls];
  }
  return out;
}

/** The picks of each outcome. The engine knows only the cells, and an outcome goes through many hands before it is shown. */
const kept = new WeakMap<Outcome, TablePick[]>();

export function keepPicks(outcome: Outcome, picks: readonly TablePick[]): void {
  if (picks.length > 0) kept.set(outcome, together(picks));
}

export const picksOf = (outcome: Outcome): TablePick[] => kept.get(outcome) ?? [];

/** One text for each table: `Picked with dice: 2d6 → 7 ([[Arms]])`. */
export function pickTexts(picks: readonly TablePick[] = []): string[] {
  return picks.map(({ by, table, rolls = [] }) => {
    const more = rolls.length > SHOWN ? `, +${rolls.length - SHOWN}` : '';
    return `${wayOf(by)}${rolls.length > 0 ? ` → ${rolls.slice(0, SHOWN).join(', ')}${more}` : ''}${table === undefined ? '' : ` ([[${table}]])`}`;
  });
}

const isObject = (raw: unknown): raw is Record<string, unknown> => typeof raw === 'object' && raw !== null;

/** How a saved row was picked; null when it has another shape. */
function readWay(by: unknown): TablePick['by'] | null {
  if (by === 'row' || by === 'cell') return by;
  if (!isObject(by)) return null;
  if (typeof by.formula === 'string') return { formula: by.formula };
  return typeof by.count === 'string' ? { count: by.count } : null;
}

/** The picks of a saved roll, without what has another shape: a file can be changed by hand. */
export function readPicks(raw: unknown): TablePick[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((pick: unknown): TablePick[] => {
    if (!isObject(pick)) return [];
    const { by, table, rolls } = pick;
    const way = readWay(by);
    if (way === null) return [];
    const numbers = Array.isArray(rolls) && rolls.every((roll) => typeof roll === 'number') ? rolls : null;
    return [{ by: way, ...(typeof table === 'string' ? { table } : {}), ...(numbers ? { rolls: numbers } : {}) }];
  });
}
