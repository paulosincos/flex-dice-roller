/** The roll history kept in the plugin's data: newest first, capped. */
import { check } from './dice/index.ts';
import type { Engine } from './dice/index.ts';
import { effectiveEngine, flagFor, splitFormula } from './engine.ts';
import { validAlias } from './inline.ts';

export interface HistoryEntry {
  /** The formula as rolled, without an engine flag. */
  formula: string;
  /** The engine that rolled it; an old entry without it was rolled by the legacy engine. */
  engine?: Engine;
  /** The total as shown. */
  total: string;
  breakdown: string;
  /** Milliseconds since the epoch. */
  at: number;
  /** The note the roll was made in, if any. */
  source?: string;
}

/** Adds `entry` on top and keeps at most `limit` entries. */
export function addEntry(history: HistoryEntry[], entry: HistoryEntry, limit: number): HistoryEntry[] {
  return [entry, ...history].slice(0, Math.max(0, limit));
}

/** The stored values whose names `known` has; anything else a version no longer uses is left out, so it is not saved again. */
export function pickKnown<T extends object>(stored: object, known: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(known)) if (Object.prototype.hasOwnProperty.call(stored, key)) out[key] = (stored as Record<string, unknown>)[key];
  return out as Partial<T>;
}

/** Reads history from stored data, dropping anything malformed. */
export function readHistory(raw: unknown, limit: number): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryEntry[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const e = item as Record<string, unknown>;
    if (typeof e.formula !== 'string' || typeof e.total !== 'string' || typeof e.at !== 'number') continue;
    out.push({
      formula: e.formula,
      total: e.total,
      ...(e.engine === 'roll20' || e.engine === 'legacy' ? { engine: e.engine } : {}),
      breakdown: typeof e.breakdown === 'string' ? e.breakdown : '',
      at: e.at,
      ...(typeof e.source === 'string' ? { source: e.source } : {}),
    });
  }
  return out.slice(0, Math.max(0, limit));
}

/** The engine that rolled an entry: entries from before the field existed are the legacy engine's. */
export function entryEngine(entry: HistoryEntry): Engine {
  return entry.engine ?? 'legacy';
}

/** The formula of an entry as typed back into a field: the flag appears only when it is needed (D15). */
export function historyFormula(entry: HistoryEntry, legacyMode: boolean): string {
  return entry.formula + flagFor(entryEngine(entry), legacyMode);
}

/** Distinct formulas, most recent first, for quick re-rolls. The same formula of two engines is two. */
export function recentFormulas(history: HistoryEntry[], max: number, legacyMode: boolean): string[] {
  const seen = new Set<string>();
  for (const e of history) {
    if (seen.size >= max) break;
    seen.add(historyFormula(e, legacyMode));
  }
  return [...seen];
}

/** Moves a note's entries when it is renamed. */
export function renameSource(history: HistoryEntry[], from: string, to: string): HistoryEntry[] {
  return history.map((e) => (e.source === from ? { ...e, source: to } : e));
}

/** A short local time for the list: today shows the time, older entries the date too. */
export function when(at: number, now: number): string {
  const d = new Date(at);
  const n = new Date(now);
  const pad = (x: number) => String(x).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const sameDay = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  return sameDay ? time : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${time}`;
}

/** Reads Dice Roller's saved formulas (`formulas` in its data.json): name → formula. */
export function readLegacyFormulas(raw: unknown): Record<string, string> {
  const formulas = (raw as { formulas?: unknown } | null)?.formulas;
  const out: Record<string, string> = {};
  if (typeof formulas !== 'object' || formulas === null) return out;
  for (const [name, formula] of Object.entries(formulas)) {
    if (typeof formula === 'string' && formula.trim() !== '') out[name.trim()] = formula.trim();
  }
  return out;
}

/**
 * Saved formulas from other plugins' data files (Dice Roller, Dice Rolls), in the
 * order given; for a repeated name the last one wins (D11). Each formula that has no
 * engine flag gets `|legacy`, so it keeps rolling the same with the Legacy mode off.
 * Names that cannot be used as a name are left out.
 */
export function importedFormulas(raws: unknown[]): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const raw of raws) Object.assign(merged, readLegacyFormulas(raw));
  const out: Record<string, string> = {};
  for (const [name, formula] of Object.entries(merged)) {
    if (!validAlias(name)) continue;
    const flags = formula.split('|').slice(1).map((f) => f.trim().toLowerCase());
    out[name] = flags.includes('legacy') || flags.includes('nolegacy') ? formula : `${formula}|legacy`;
  }
  return out;
}

/**
 * The formula after clicking a die button: `1d20` then `2d20`, and a
 * different die is added on (`2d20+1d6`). `end` is where the formula ends in
 * `text`: the die goes there, and what follows (a flag, free text) stays.
 */
export function addDie(text: string, faces: number, end = text.length): string {
  const cut = Math.max(0, Math.min(end, text.length));
  const head = text.slice(0, cut);
  const f = head.trim();
  const rest = text.slice(cut);
  if (f === '') return `1d${faces}${rest}`;
  const spaces = head.slice(head.replace(/\s+$/, '').length);
  const last = f.match(new RegExp(`(^|[+\\-*/(\\s])(\\d*)d${faces}$`));
  if (last) {
    const n = last[2] === '' ? 1 : Number(last[2]);
    return `${f.slice(0, f.length - last[0].length)}${last[1]}${n + 1}d${faces}${spaces}${rest}`;
  }
  return `${f}+1d${faces}${spaces}${rest}`;
}

/** A die button on a typed field: the die goes at the end of the formula, before the flag and any free text. */
export function dieButton(text: string, faces: number, legacyMode: boolean): string {
  const typed = text.trim();
  const split = splitFormula(typed);
  let end = typed.length;
  if (!('error' in split)) {
    const checked = check(split.formula, { engine: effectiveEngine(split.flag, legacyMode) });
    end = 'ok' in checked ? checked.end : split.formula.length;
  }
  return addDie(typed, faces, end);
}
