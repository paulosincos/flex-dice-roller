/**
 * The count and the faces a die of the Dice Roller notation has when it omits
 * them (`d6`, `3d`), which Dice Roller lets the user set. Pure, so it runs under
 * plain Node; the plugin keeps the values and reads the data file.
 */
import type { DicerollerDefaults } from 'diceglot';

/** What a die has without a setting: one die, and 100 faces. */
export const DEFAULT_COUNT = 1;
export const DEFAULT_FACES = 100;
/** The largest number a formula can hold; the engine throws when a default is larger. */
const MAX_DEFAULT = 1_000_000_000;

/** The two settings, as the plugin keeps them. */
export interface DefaultSettings {
  defaultCount: number;
  defaultFaces: number;
}

/** The value of a stored number when it is a whole number from 1 up, and null for anything else (text, a fraction, 0, a negative, NaN). */
export function wholeNumber(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= MAX_DEFAULT ? raw : null;
}

/** A saved setting: its value when it is a whole number from 1 up, and `fallback` otherwise. */
export function readDefault(raw: unknown, fallback: number): number {
  return wholeNumber(raw) ?? fallback;
}

/** What the engine is given: the settings as a request reads them. */
export function defaultsOf(settings: DefaultSettings): DicerollerDefaults {
  return { count: settings.defaultCount, faces: settings.defaultFaces };
}

/**
 * The defaults set in the data files of Dice Roller (`defaultRoll`, the count, and `defaultFace`, the
 * faces), in the order given; for a repeated one the last wins. A value that is not a whole number from 1 up is left out.
 */
export function importedDefaults(raws: unknown[]): { count?: number; faces?: number } {
  const out: { count?: number; faces?: number } = {};
  for (const raw of raws) {
    if (typeof raw !== 'object' || raw === null) continue;
    const data = raw as Record<string, unknown>;
    const count = wholeNumber(data.defaultRoll);
    const faces = wholeNumber(data.defaultFace);
    if (count !== null) out.count = count;
    if (faces !== null) out.faces = faces;
  }
  return out;
}

/**
 * The settings after an import: an imported value replaces one that is still the usual (1 die, 100 faces)
 * and never one the user changed here. `changed` says whether anything is different.
 */
export function withImportedDefaults(current: DefaultSettings, imported: { count?: number; faces?: number }): DefaultSettings & { changed: boolean } {
  const defaultCount = current.defaultCount === DEFAULT_COUNT ? (imported.count ?? current.defaultCount) : current.defaultCount;
  const defaultFaces = current.defaultFaces === DEFAULT_FACES ? (imported.faces ?? current.defaultFaces) : current.defaultFaces;
  return { defaultCount, defaultFaces, changed: defaultCount !== current.defaultCount || defaultFaces !== current.defaultFaces };
}
