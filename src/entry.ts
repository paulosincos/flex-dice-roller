import type { RollPart } from 'diceglot';
import type { Faces } from './coin.ts';
import type { NotationName } from './engine.ts';
import type { RollData } from './text.ts';

/** A roll in the history. It is written to a file as it is, so its fields keep their names. */
export interface HistoryEntry {
  /** The same on every device of a synced vault. */
  id: string;
  /** What was rolled, without its flags. */
  formula: string;
  /** The coin that the roll asked for. */
  coin?: Faces;
  label?: string;
  /** Without one, it was rolled in the Dice Roller notation. */
  notation?: NotationName;
  /** When it was rolled, in milliseconds. */
  at: number;
  /** The path of the note it was rolled in. */
  source?: string;
  roll?: Omit<RollData, 'formula'>;
  /** The texts of a roll of version 0.2.0, which has no `roll`. */
  old?: { total: string; breakdown: string };
  /** The dice, to edit the roll. */
  parts?: RollPart[];
  /** It is the rows of a table, and not a formula. */
  table?: true;
  /** It was too large, so some of its dice were left out. */
  cut?: true;
  /** It was taken back. */
  undone?: true;
  /** The roll it was edited from, and its result, which still says something when that roll is gone. */
  from?: { id: string; text: string };
  /** The new roll that it was edited into. */
  edited?: string;
  /** When it was pinned; below zero, when it was let go. */
  pin?: number;
}
