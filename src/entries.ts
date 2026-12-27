/** The list of saved rolls, newest first: read from a file, kept short, and followed when a note moves. Nothing here changes the list it gets. */
import type { RollPart } from 'diceglot';
import { isFaces } from './coin.ts';
import { markedNotation } from './engine.ts';
import type { SelectableNotation } from './engine.ts';
import type { HistoryEntry } from './entry.ts';
import { EDITABLE, historyFormula, isObject, isPinned, readRoll } from './history.ts';

const textIn = (raw: unknown): string | undefined => (typeof raw === 'string' ? raw : undefined);
const yesIn = (raw: unknown): true | undefined => (raw === true ? true : undefined);
const numberIn = (raw: unknown): number | undefined => (typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined);

const areNumbers = (raw: unknown): boolean => Array.isArray(raw) && raw.every((item) => typeof item === 'number');

/** Does it look like a die that the engine gave? The engine checks the rest when the roll is edited. */
const isPartDie = (raw: unknown): boolean =>
  isObject(raw) && typeof raw.id === 'number' && typeof raw.die === 'string' && areNumbers(raw.rolls) && areNumbers(raw.thrownIds) && Array.isArray(raw.explosions);

function isPart(raw: unknown): raw is RollPart {
  if (!isObject(raw) || typeof raw.text !== 'string') return false;
  const { op, dice, rolled } = raw;
  const goodDice = dice === undefined || (Array.isArray(dice) && dice.every(isPartDie));
  return goodDice && (op === undefined || op === '+' || op === '-') && (rolled === undefined || isObject(rolled));
}

type Optional = Omit<HistoryEntry, 'id' | 'formula' | 'at' | 'old'>;

/** How each field that an entry can go without is read. What has another shape is as if it was not there. */
const READERS: { [Field in keyof Required<Optional>]: (raw: unknown) => Optional[Field] } = {
  coin: (raw) => (isFaces(raw) ? raw : undefined),
  label: textIn,
  notation: (raw) => (raw === 'narrative' ? raw : (markedNotation(raw) ?? undefined)),
  source: textIn,
  roll: (raw) => readRoll(raw) ?? undefined,
  parts: (raw) => (Array.isArray(raw) && raw.length > 0 && raw.every(isPart) ? raw : undefined),
  table: yesIn,
  cut: yesIn,
  undone: yesIn,
  from: (raw) => (isObject(raw) && typeof raw.id === 'string' && typeof raw.text === 'string' ? { id: raw.id, text: raw.text } : undefined),
  edited: textIn,
  pin: numberIn,
};

function readOld(raw: unknown): HistoryEntry['old'] {
  if (!isObject(raw) || typeof raw.total !== 'string') return undefined;
  return { total: raw.total, breakdown: textIn(raw.breakdown) ?? '' };
}

/** An id made from the roll itself, so that every device gives the same one to an entry that was saved without it. */
function idFrom({ at, formula, old }: Pick<HistoryEntry, 'at' | 'formula' | 'old'>): string {
  let hash = 0x811c9dc5; // FNV-1a
  for (const char of JSON.stringify([formula, old?.total, old?.breakdown])) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return `${at.toString(36)}-${hash.toString(36)}`;
}

/** The last moment that a `Date` can hold. */
const LAST_TIME = 8.64e15;

function readEntry(raw: unknown): HistoryEntry | null {
  if (!isObject(raw)) return null;
  const formula = textIn(raw.formula);
  const at = numberIn(raw.at);
  if (!formula?.trim() || at === undefined || Math.abs(at) > LAST_TIME) return null;

  const found: Record<string, unknown> = {};
  for (const [field, read] of Object.entries(READERS)) {
    const value = read(raw[field]);
    if (value !== undefined) found[field] = value;
  }
  // Version 0.2.0 has the texts beside the formula.
  const old = readOld(raw.old) ?? readOld(raw);
  if (!old && !found.roll) return null;
  return { id: textIn(raw.id) || idFrom({ at, formula, old }), formula, at, ...found, ...(old ? { old } : {}) };
}

/** Gives another id to an entry whose id a newer one has: `x`, `x-2`, `x-3`. */
function withOwnIds(entries: readonly HistoryEntry[]): HistoryEntry[] {
  const taken = new Set(entries.map((entry) => entry.id));
  const seen = new Set<string>();
  return entries.map((entry) => {
    let { id } = entry;
    if (seen.has(id)) {
      for (let n = 2; taken.has(id); n++) id = `${entry.id}-${n}`;
      taken.add(id);
    }
    seen.add(id);
    return id === entry.id ? entry : { ...entry, id };
  });
}

/** The entries of a saved list, of any version. A file can be changed by hand, so what cannot be read is left out. */
export function readEntries(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return withOwnIds(raw.map(readEntry).filter((entry) => entry !== null));
}

function withoutParts(entry: HistoryEntry): HistoryEntry {
  const rest = { ...entry };
  delete rest.parts;
  return rest;
}

/** The newest `limit` entries and the pinned ones, with the dice only of those that can be edited. The same list when it is already so. */
export function keepNewest(entries: HistoryEntry[], limit: number): HistoryEntry[] {
  let newer = 0;
  const kept = entries.flatMap((entry) => {
    if (isPinned(entry)) return [entry];
    const place = newer++;
    if (place >= limit) return [];
    return [place >= EDITABLE && entry.parts ? withoutParts(entry) : entry];
  });
  return kept.length === entries.length && kept.every((entry, i) => entry === entries[i]) ? entries : kept;
}

/** The last `max` different formulas, newest first, as they are typed. */
export function recentOf(entries: readonly HistoryEntry[], max: number, selected: SelectableNotation): string[] {
  const formulas = new Set<string>();
  for (const entry of entries) {
    if (formulas.size >= max) break;
    if (!entry.table) formulas.add(historyFormula(entry, selected));
  }
  return [...formulas];
}

/** The entries of the note `from` go with it to `to`. */
export function followNote(entries: readonly HistoryEntry[], from: string, to: string): HistoryEntry[] {
  return entries.map((entry) => (entry.source === from ? { ...entry, source: to } : entry));
}

const padded = (n: number, length = 2): string => String(n).padStart(length, '0');
const timeText = (date: Date): string => `${padded(date.getHours())}:${padded(date.getMinutes())}`;
const dayText = (date: Date): string => `${padded(date.getFullYear(), 4)}-${padded(date.getMonth() + 1)}-${padded(date.getDate())}`;

/** When an entry was rolled, in the local time: `21:04`, with the day before it when it is not the one of `now`. */
export function clockText(at: number, now: number): string {
  const when = new Date(at);
  const day = dayText(when);
  return day === dayText(new Date(now)) ? timeText(when) : `${day} ${timeText(when)}`;
}

const DAY = 24 * 60 * 60 * 1000;

/** From when to when some entries were rolled: `20:13–23:50`, with the day before it as in `clockText`. A game that passes midnight has only the day it started. */
export function spanText(from: number, to: number, now: number): string {
  const start = clockText(from, now);
  if (start === clockText(to, now)) return start;
  return to - from < DAY ? `${start}–${timeText(new Date(to))}` : `${start} – ${clockText(to, now)}`;
}
