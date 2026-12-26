/**
 * What the places of the notes show, by key. The same roll can be open in more
 * than one panel (the note being read and the note being edited), so the result
 * belongs to the key and not to a panel: a click in one of them changes all.
 *
 * A roll that waits for a table ends later, so only the newest one of a key
 * counts. Pure, so it runs under plain Node: a panel is a `View`, and draws.
 */
import { after, all, isPromise, reason } from './tables.ts';
import type { Maybe } from './tables.ts';

type Failed = { error: string };

/** A panel that shows the result of a key. */
export interface View<T> {
  /** Draws a result; `fresh` when it comes from a click, and not from opening the note. */
  show: (state: T, fresh: boolean) => void;
  /** A roll is waiting for a table, or, with `shown`, its dice are still on their way: what shows can stay until they land. */
  pending: (shown: boolean) => void;
  /** The roll failed, and there is no result to go back to. */
  fail: (error: string) => void;
  /** Rolls it, for `renew`; absent in a panel that only shows. */
  roll?: () => Maybe<T | Failed>;
}

/** A roll on its way. `kept`: its result is remembered; false once the key was forgotten. */
interface Run {
  /** The key it is for, which changes with the name of the note. */
  key: string;
  kept: boolean;
  /** Its result is remembered also when no panel shows it. */
  unseen?: boolean;
  /** Shows the result now; only while its dice are on their way. */
  finish?: () => void;
}

/** Shows a result that is known, and calls `then` when it can be seen: at once, or later. */
export type Hold<T> = (result: T, then: () => void) => void;

/** How many results of a key can be taken back. */
const MAX_PAST = 10;

/** The results of a key. */
interface Results<T> {
  /** The one that shows; undefined when it is to be rolled again. */
  now: T | undefined;
  /** The ones before it, the newest last. */
  past: T[];
}

type First<T> = () => Maybe<T | Failed>;

/** The panels of a key, each with the roll it starts from. */
interface Panels<T> {
  /** The key they show, which changes with the name of the note. */
  key: string;
  views: Map<View<T>, First<T>>;
}

/** What each key had before the whole note rolled; null for one that had nothing. */
export type Before<T> = ReadonlyMap<string, Results<T> | null>;

export class Board<T extends object> {
  private results = new Map<string, Results<T>>();
  private running = new Map<string, Run>();
  private views = new Map<string, Panels<T>>();

  /** The result the panels of `key` show. */
  state(key: string): T | undefined {
    return this.results.get(key)?.now;
  }

  /** Does a panel show this key? */
  isOpen(key: string): boolean {
    return this.views.has(key);
  }

  /** The result an undo goes back to. */
  before(key: string): T | undefined {
    const past = this.results.get(key)?.past ?? [];
    return past[past.length - 1];
  }

  /**
   * Opens a panel: it shows the result of `key`, or waits for the roll on its way, or else
   * starts with what `first` gives. `fits` says if a result is for what the note has now: when it is not, the last one that
   * is comes back, or `first` starts again. Gives the function that closes the panel.
   */
  open(key: string, view: View<T>, first: First<T>, fits: (state: T) => boolean = () => true): () => void {
    const panels = this.views.get(key) ?? { key, views: new Map<View<T>, First<T>>() };
    const { views } = panels;
    this.views.set(key, panels);
    views.set(view, first);
    const results = this.results.get(key);
    if (results?.now && !fits(results.now)) {
      do results.now = results.past.pop();
      while (results.now && !fits(results.now));
    }
    const state = this.state(key);
    // A roll that was forgotten is for something that is gone (another notation), so it is not waited for.
    const run = this.running.get(key);
    if (run?.kept) view.pending(run.finish !== undefined);
    else if (state) view.show(state, false);
    else this.start(key, first, false);
    return () => {
      const { key } = panels;
      // The last panel closes: the result does not wait for its dice, or it would be lost.
      if (views.size === 1 && views.has(view)) this.running.get(key)?.finish?.();
      views.delete(view);
      if (views.size === 0 && this.views.get(key) === panels) this.views.delete(key);
    };
  }

  /**
   * A click: rolls again for every panel of `key`. `done` gets the result, or the error, once it is drawn;
   * it is not called when a newer roll took its place, or when every panel has closed. `hold` shows the dice first.
   */
  roll(key: string, work: () => Maybe<T | Failed>, done: (result: T | Failed) => void, hold?: Hold<T>): void {
    this.start(key, work, true, done, hold);
  }

  private start(key: string, work: () => Maybe<T | Failed>, fresh: boolean, done?: (result: T | Failed) => void, hold?: Hold<T>, unseen = false): void {
    this.running.get(key)?.finish?.();
    const run: Run = { key, kept: true, unseen };
    this.running.set(key, run);
    const settle = (result: T | Failed): void => {
      const { key } = run;
      if (this.running.get(key) !== run) return;
      this.running.delete(key);
      const views = this.viewsOf(key);
      if (views.length === 0 && !run.unseen) return;
      if ('error' in result) {
        // Back to what was shown before, in every panel that was waiting.
        const state = this.state(key);
        for (const view of views) {
          if (state) view.show(state, false);
          else view.fail(result.error);
        }
      } else {
        if (run.kept) this.put(key, result);
        for (const view of views) view.show(result, fresh);
      }
      done?.(result);
    };
    const land = (result: T | Failed): void => {
      if (!hold || 'error' in result || this.running.get(run.key) !== run) {
        settle(result);
        return;
      }
      run.finish = () => {
        run.finish = undefined;
        settle(result);
      };
      hold(result, () => run.finish?.());
      // It may have ended already, when there are no dice to throw.
      if (this.running.get(run.key) === run) for (const view of this.viewsOf(run.key)) view.pending(true);
    };
    const result = work();
    if (isPromise(result)) for (const view of this.viewsOf(key)) view.pending(false);
    void after(isPromise(result) ? result.catch((e: unknown): Failed => ({ error: reason(e) })) : result, land);
  }

  /** The new result of `key`; the one it had can come back. */
  private put(key: string, state: T): void {
    const results = this.results.get(key) ?? { now: undefined, past: [] };
    if (results.now) results.past = [...results.past, results.now].slice(-MAX_PAST);
    results.now = state;
    this.results.set(key, results);
  }

  private viewsOf(key: string): View<T>[] {
    return [...(this.views.get(key)?.views.keys() ?? [])];
  }

  /** Goes back to the result before, in every panel. Gives the one that was taken back, or null when there is none before it. */
  undo(key: string): T | null {
    this.running.get(key)?.finish?.();
    const results = this.results.get(key);
    const before = results?.past.pop();
    if (!results || !before) return null;
    const undone = results.now;
    results.now = before;
    // A roll on its way was made after the one that is taken back.
    this.running.delete(key);
    for (const view of this.viewsOf(key)) view.show(before, false);
    return undone ?? before;
  }

  /**
   * Rolls every key of `rolls`, and every key that starts with `prefix` and has a panel, seen or not and rolled before or
   * not, unless `keep` says that its result stays. One that cannot be rolled stays as it is. Gives what the ones that
   * rolled had before, for `takeBack`, once all of them ended.
   */
  renew(prefix: string, rolls: ReadonlyMap<string, () => Maybe<T | Failed>>, keep: (state: T) => boolean = () => false): Maybe<Before<T>> {
    this.finish(prefix);
    const open = [...this.views.keys()].filter((key) => key.startsWith(prefix));
    const ends: Maybe<[string, Results<T> | null] | null>[] = [];
    for (const key of new Set([...rolls.keys(), ...open])) {
      const results = this.results.get(key);
      if (results?.now && keep(results.now)) continue;
      const work = (rolls.get(key) ?? this.viewsOf(key).find((view) => view.roll)?.roll)?.();
      if (!work || (!isPromise(work) && 'error' in work)) continue;
      const result = isPromise(work) ? work.catch((e: unknown): Failed => ({ error: reason(e) })) : work;
      const had = results ? { ...results } : null;
      this.start(key, () => result, true, undefined, undefined, true);
      ends.push(after(result, (end) => ('error' in end ? null : [key, had])));
    }
    return after(all(ends), (done) => new Map(done.filter((one) => one !== null)));
  }

  /** Goes back to what each key had before `renew`, also when it rolled again after it: one that had nothing starts again in its panels. */
  takeBack(before: Before<T>): void {
    for (const [key, had] of before) {
      this.running.get(key)?.finish?.();
      this.running.delete(key);
      if (had?.now) {
        this.results.set(key, { ...had });
        for (const view of this.viewsOf(key)) view.show(had.now, false);
        continue;
      }
      this.results.delete(key);
      const [first] = this.views.get(key)?.views.values() ?? [];
      if (first) this.start(key, first, false);
    }
  }

  /** Shows the results whose dice are on their way. */
  private finish(prefix: string): void {
    for (const [key, run] of [...this.running]) if (key.startsWith(prefix)) run.finish?.();
  }

  /** The keys that start with `from` start with `to` now: the note has another name. Its panels stay open, and show the same. */
  rename(from: string, to: string): void {
    this.finish(from);
    const move = <V>(map: Map<string, V>, moved?: (value: V, key: string) => void) => {
      for (const [key, value] of [...map]) {
        if (!key.startsWith(from)) continue;
        const now = to + key.slice(from.length);
        map.delete(key);
        map.set(now, value);
        moved?.(value, now);
      }
    };
    move(this.results);
    move(this.views, (panels, key) => {
      panels.key = key;
    });
    move(this.running, (run, key) => {
      run.key = key;
      run.unseen = true;
    });
  }

  /**
   * Forgets the results of the keys that start with `prefix` (all of them when it is empty). A roll on its way
   * still ends in the panels that are open, so none is left waiting, but it is not remembered.
   */
  forget(prefix = ''): void {
    this.finish(prefix);
    for (const key of [...this.results.keys()]) if (key.startsWith(prefix)) this.results.delete(key);
    this.running.forEach((run, key) => {
      if (key.startsWith(prefix)) run.kept = false;
    });
  }

  /** Nothing is drawn any more: what is on its way is dropped. */
  stop(): void {
    this.results.clear();
    this.running.clear();
    this.views.clear();
  }
}
