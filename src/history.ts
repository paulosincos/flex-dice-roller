/** The roll history: what an entry keeps, newest first, capped. */
import type { RollPart } from 'diceglot';
import { coinFlag, isCoin } from './coin.ts';
import type { NotationName } from './engine.ts';
import type { HistoryEntry } from './entry.ts';
import type { ValueOptions } from './format.ts';
import type { Line, Lines, Piece } from './lines.ts';
import { flagFor } from './notation.ts';
import type { SelectableNotation } from './notation.ts';
import { NOTATION_NAMES } from './messages.ts';
import { readPicks } from './picks.ts';
import { cutPieces, resultText, withCoin, writtenText } from './text.ts';
import type { RollData } from './text.ts';

/** The largest size of the parts of an entry, in characters: about 50 dice. The file is written at each roll. */
const MAX_PARTS = 6 * 1024;
/** The largest size of the lines of an entry before only the first dice of each are kept. */
const MAX_LINES = 6 * 1024;
/** How many dice of a result are shown, and kept in a roll that is too large. */
export const SHOWN_DICE = 20;
/** How many results are shown before the others are one number. */
export const SHOWN_RESULTS = 12;

let made = 0;
/** An id no other entry has, on this device or another. */
export function newId(at = Date.now()): string {
  return `${at.toString(36)}-${(made++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** What an entry says besides its roll. */
export type EntryFacts = Pick<HistoryEntry, 'label' | 'coin' | 'notation' | 'source' | 'table' | 'from'>;

/** An entry for a roll; what is too large to be written at each roll is left out. */
export function makeEntry(data: RollData, rest: EntryFacts, parts: RollPart[] | null = null, at = Date.now()): HistoryEntry {
  const { formula, ...full } = data;
  const large = JSON.stringify(full.lines).length + JSON.stringify(full.whole).length > MAX_LINES;
  const cut = (pieces: Piece[] | null) => (large && pieces ? cutPieces(pieces, SHOWN_DICE) : pieces);
  // A long text of a note is cut too, and its link has the rest.
  const room = Math.max(40, Math.floor(MAX_LINES / full.lines.length));
  const short = (value: Line['value']): Line['value'] => (large && rest.table && value.kind === 'text' && value.text.length > room ? { kind: 'text', text: `${value.text.slice(0, room)}…` } : value);
  const roll = large ? { ...full, whole: cut(full.whole), lines: full.lines.map((line) => ({ ...line, value: short(line.value), pieces: cut(line.pieces) })) } : full;
  return {
    id: newId(at),
    formula,
    ...(rest.label ? { label: rest.label } : {}),
    ...(rest.coin ? { coin: rest.coin } : {}),
    at,
    ...(rest.notation ? { notation: rest.notation } : {}),
    ...(rest.source ? { source: rest.source } : {}),
    ...(rest.table ? { table: true as const } : {}),
    ...(rest.from ? { from: rest.from } : {}),
    roll,
    ...(large ? { cut: true as const } : {}),
    ...(parts && JSON.stringify(parts).length <= MAX_PARTS ? { parts } : {}),
  };
}

/** The results of an entry as text, without the dice. */
export function entryTotal(entry: HistoryEntry, options: ValueOptions): string {
  const { roll } = entry;
  if (!roll) return entry.old?.total ?? '';
  return resultText(roll, options);
}

/** The whole roll of an entry as text, as it is copied: `Fighting: 1d8+2 → [5]+2 → 7`. */
export function entryText(entry: HistoryEntry, options: ValueOptions, escape = false): string {
  if (entry.roll) return writtenText({ formula: entry.formula, ...entry.roll }, { ...options, title: entry.label, formula: true, dice: true, escape });
  const { total, breakdown } = entry.old ?? { total: '', breakdown: '' };
  return [entry.formula, breakdown === total ? '' : breakdown].filter((text) => text !== '').join(' → ') + ` → ${total}`;
}

/** How many of the newest entries can be edited, besides the pinned ones. The file is written at each roll. */
export const EDITABLE = 100;

export function isPinned(entry: Pick<HistoryEntry, 'pin'>): boolean {
  return (entry.pin ?? 0) > 0;
}

/** The entries of a saved object that are texts: a file changed by hand can have anything. */
export function onlyTexts(saved: unknown): Record<string, string> {
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

/** Pins the entry, or lets it go. */
export function setPinned(history: HistoryEntry[], id: string, pinned: boolean, now = Date.now()): HistoryEntry[] {
  return history.map((entry) => (entry.id === id ? { ...entry, pin: pinned ? now : -now } : entry));
}

/** Puts entries back where they were. */
export function putBack(history: HistoryEntry[], entries: readonly HistoryEntry[]): HistoryEntry[] {
  const ids = new Set(history.map((entry) => entry.id));
  return [...history, ...entries.filter((entry) => !ids.has(entry.id))].sort((a, b) => b.at - a.at);
}

/** Marks the entry as taken back. */
export function markUndone(history: HistoryEntry[], id: string): HistoryEntry[] {
  return history.map((entry) => (entry.id === id ? { ...entry, undone: true as const } : entry));
}

/** Marks the entry `id` as edited, with the new roll. */
export function markEdited(history: HistoryEntry[], id: string, edited: string): HistoryEntry[] {
  return history.map((entry) => (entry.id === id ? { ...entry, edited } : entry));
}

/** The stored values whose names `known` has; anything else a version no longer uses is left out, so it is not saved again. */
export function pickKnown<T extends object>(stored: object, known: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(known)) if (Object.prototype.hasOwnProperty.call(stored, key)) out[key] = (stored as Record<string, unknown>)[key];
  return out as Partial<T>;
}

/** Is it something with fields? */
export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The lines of a stored entry, or null when they are not what this version draws. */
export function readRoll(raw: unknown): HistoryEntry['roll'] | null {
  if (!isObject(raw) || !Array.isArray(raw.lines) || raw.lines.length === 0) return null;
  const pieces = (value: unknown): boolean => value === null || (Array.isArray(value) && value.every((piece) => typeof piece === 'string' || (isObject(piece) && typeof piece.die === 'string')));
  const good = raw.lines.every((line) => {
    if (!isObject(line) || !isObject(line.value) || !pieces(line.pieces)) return false;
    const { coin } = line;
    if (coin !== undefined && !isCoin(coin)) return false;
    if (line.tosses !== undefined && !(Array.isArray(line.tosses) && line.tosses.length > 0 && line.tosses.every((face) => face === 1 || face === 2))) return false;
    // A file that was changed by hand can have anything in the place of a text.
    if ([line.label, line.from].some((said) => said !== undefined && said !== null && typeof said !== 'string')) return false;
    const { kind, value, text, items } = line.value;
    if (kind === 'tally') return Array.isArray(items) && items.every((item) => isObject(item) && typeof item.count === 'number' && typeof item.symbol === 'string');
    return (kind === 'number' && typeof value === 'number') || (kind === 'text' && typeof text === 'string');
  });
  if (!good || !pieces(raw.whole ?? null)) return null;
  const lines = raw as unknown as Lines;
  const picks = readPicks(raw.picks);
  const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((note) => typeof note === 'string') : []);
  const about = texts(raw.formulaNotes);
  return { lines: lines.lines.map((line) => (line.coin ? withCoin(line, line.coin) : line)), whole: lines.whole ?? null, notes: texts(raw.notes), ...(about.length > 0 ? { formulaNotes: about } : {}), average: raw.average === true, ...(picks.length > 0 ? { picks } : {}) };
}

/** The notation an entry was rolled with: the Dice Roller one when it has no such field. */
export function entryNotation(entry: Pick<HistoryEntry, 'notation'>): NotationName {
  return entry.notation ?? 'obsidiandiceroller';
}

/** The name of the notation to show with an entry: only when it is not the selected one, otherwise null. Narrative dice have no notation to name. */
export function notationLabel(entry: HistoryEntry, selected: SelectableNotation): string | null {
  const notation = entryNotation(entry);
  return notation === selected || notation === 'narrative' ? null : NOTATION_NAMES[notation];
}

/** The formula of an entry as typed back into a field: the marker appears only when it is needed, and the coin when the roll asked for it. */
export function historyFormula(entry: Pick<HistoryEntry, 'formula' | 'notation' | 'coin'>, selected: SelectableNotation): string {
  return entry.formula + flagFor(entryNotation(entry), selected) + (entry.coin ? coinFlag(entry.coin) : '');
}

