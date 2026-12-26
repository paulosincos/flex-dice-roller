/** The history divided into sessions. Pure, so it runs under plain Node. */
import type { HistoryEntry } from './entry.ts';

/** A session ends after this long with no roll, in milliseconds: a game that passes midnight stays whole. */
export const SESSION_GAP = 4 * 60 * 60 * 1000;

export interface Session {
  /** The id of its first roll, which does not change with a new one. */
  id: string;
  start: number;
  /** Newest first. */
  entries: HistoryEntry[];
}

/** The sessions of a history, both newest first. */
export function sessionsOf(history: readonly HistoryEntry[]): Session[] {
  const out: Session[] = [];
  let before = 0;
  for (const entry of history) {
    const last = out[out.length - 1];
    if (last && before - entry.at <= SESSION_GAP) {
      last.entries.push(entry);
      last.id = entry.id;
      last.start = entry.at;
    } else out.push({ id: entry.id, start: entry.at, entries: [entry] });
    before = entry.at;
  }
  return out;
}

/** When the session of a roll made now started. */
export function sessionStart(history: readonly HistoryEntry[], now: number): number {
  const [last] = sessionsOf(history);
  return last && now - last.entries[0].at <= SESSION_GAP ? last.start : now;
}
