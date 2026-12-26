/**
 * The history in a file of its own. The file can be changed by another device that syncs the folder, so it is read
 * again before it is written when it is not the one that was left there. Pure, so it runs under plain Node:
 * `main.ts` gives the functions that touch the disk.
 */
import { keepNewest, readEntries } from './entries.ts';
import type { HistoryEntry } from './entry.ts';

export interface Disk {
  /** The text of the file; null when there is none. */
  read: () => Promise<string | null>;
  write: (text: string) => Promise<void>;
  /** When the file was changed; null when there is none. */
  changed: () => Promise<number | null>;
  /** Keeps a copy of a file that cannot be read, so nothing is lost. */
  setAside: (text: string) => Promise<void>;
}

const VERSION = 1;

/**
 * Joins what this device has with what another one left in the file. `known` are the ids that were in the file the
 * last time it was seen here: one of them that is missing on a side was deleted there.
 */
export function mergeHistories(mine: readonly HistoryEntry[], theirs: readonly HistoryEntry[], known: ReadonlySet<string>): HistoryEntry[] {
  const other = new Map(theirs.map((entry) => [entry.id, entry]));
  const own = new Set(mine.map((entry) => entry.id));
  const merged = mine
    .filter((entry) => other.has(entry.id) || !known.has(entry.id))
    // What was marked on the other device stays marked.
    .map((entry) => {
      const theirs = other.get(entry.id);
      const pin = [entry.pin ?? 0, theirs?.pin ?? 0].sort((a, b) => Math.abs(b) - Math.abs(a))[0];
      return { ...theirs, ...entry, ...(pin === 0 ? {} : { pin }) };
    });
  for (const entry of theirs) if (!own.has(entry.id) && !known.has(entry.id)) merged.push(entry);
  return merged.sort((a, b) => b.at - a.at);
}

export class HistoryStore {
  entries: HistoryEntry[] = [];
  private known: Set<string> = new Set();
  private stamp: number | null = null;
  private writing: Promise<void> | null = null;
  private again = false;
  private readonly disk: Disk;
  private readonly limit: () => number;
  /** Called when the entries change because of the file. */
  private readonly onChange: () => void;

  constructor(disk: Disk, limit: () => number, onChange: () => void) {
    this.disk = disk;
    this.limit = limit;
    this.onChange = onChange;
  }

  private async readFile(): Promise<HistoryEntry[] | null> {
    const text = await this.disk.read();
    if (text === null) return null;
    try {
      const raw = JSON.parse(text) as { entries?: unknown };
      if (!Array.isArray(raw.entries)) throw new Error('No entries.');
      return readEntries(raw.entries);
    } catch {
      await this.disk.setAside(text);
      return null;
    }
  }

  /** Reads the file. `old` are the entries of a version that kept them somewhere else; true when they were moved here. */
  async load(old: readonly HistoryEntry[] = []): Promise<boolean> {
    const stored = await this.readFile();
    this.stamp = await this.disk.changed();
    this.known = new Set((stored ?? []).map((entry) => entry.id));
    this.entries = keepNewest(mergeHistories(stored ?? [], old, new Set()), this.limit());
    if (old.length === 0) return false;
    await this.save();
    return true;
  }

  /** Changes the entries, and saves them. */
  change(make: (entries: HistoryEntry[]) => HistoryEntry[]): Promise<void> {
    this.entries = keepNewest(make(this.entries), this.limit());
    return this.save();
  }

  /** Reads what another device left, if it did. */
  async refresh(): Promise<void> {
    if (this.writing) return this.writing;
    const now = await this.disk.changed();
    if (now === null || now === this.stamp) return;
    await this.save(true);
  }

  /** One write at a time; the ones asked for meanwhile are one more, with the last state. */
  private save(onlyIfMine = false): Promise<void> {
    if (this.writing) {
      this.again = true;
      return this.writing;
    }
    const work = async () => {
      try {
        do {
          this.again = false;
          await this.write(onlyIfMine);
          onlyIfMine = false;
        } while (this.again);
      } finally {
        this.writing = null;
      }
    };
    this.writing = work();
    return this.writing;
  }

  private async write(onlyIfMine: boolean): Promise<void> {
    const now = await this.disk.changed();
    if (now !== null && now !== this.stamp) {
      const theirs = await this.readFile();
      if (theirs) {
        this.entries = keepNewest(mergeHistories(this.entries, theirs, this.known), this.limit());
        this.onChange();
        const ids = new Set(theirs.map((entry) => entry.id));
        // Nothing here that the file does not have: writing it again would only start another sync.
        if (onlyIfMine && this.entries.length === ids.size && this.entries.every((entry) => ids.has(entry.id))) {
          this.known = ids;
          this.stamp = now;
          return;
        }
      }
    }
    const saved = this.entries;
    await this.disk.write(JSON.stringify({ version: VERSION, entries: saved }));
    this.known = new Set(saved.map((entry) => entry.id));
    this.stamp = await this.disk.changed();
  }
}
