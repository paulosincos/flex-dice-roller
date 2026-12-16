/**
 * What the places of the notes show, by key. The same roll can be open in more
 * than one panel (the note being read and the note being edited), so the result
 * belongs to the key and not to a panel: a click in one of them changes all.
 *
 * A roll that waits for a table ends later, so only the newest one of a key
 * counts. Pure, so it runs under plain Node: a panel is a `View`, and draws.
 */
import { after, isPromise, reason } from './tables.ts';
import type { Maybe } from './tables.ts';

/** A panel that shows the result of a key. */
export interface View<T> {
  /** Draws a result; `fresh` when it comes from a click, and not from opening the note. */
  show: (state: T, fresh: boolean) => void;
  /** A roll is waiting for a table. */
  pending: () => void;
  /** The roll failed, and there is no result to go back to. */
  fail: (error: string) => void;
}

type Failed = { error: string };

/** A roll on its way. `kept`: its result is remembered; false once the key was forgotten. */
interface Run {
  kept: boolean;
}

export class Board<T extends object> {
  private states = new Map<string, T>();
  private running = new Map<string, Run>();
  private views = new Map<string, Set<View<T>>>();

  /** The result the panels of `key` show. */
  state(key: string): T | undefined {
    return this.states.get(key);
  }

  /**
   * Opens a panel: it shows the result of `key`, or waits for the roll on its way, or else
   * rolls with `first`. Gives the function that closes the panel.
   */
  open(key: string, view: View<T>, first: () => Maybe<T | Failed>): () => void {
    const views = this.views.get(key) ?? new Set<View<T>>();
    this.views.set(key, views.add(view));
    const state = this.states.get(key);
    // A roll that was forgotten is for something that is gone (another notation), so it is not waited for.
    if (this.running.get(key)?.kept) view.pending();
    else if (state) view.show(state, false);
    else this.start(key, first, false);
    return () => {
      views.delete(view);
      if (views.size === 0 && this.views.get(key) === views) this.views.delete(key);
    };
  }

  /**
   * A click: rolls again for every panel of `key`. `done` gets the result, or the error, once it is drawn;
   * it is not called when a newer roll took its place, or when every panel has closed.
   */
  roll(key: string, work: () => Maybe<T | Failed>, done: (result: T | Failed) => void): void {
    this.start(key, work, true, done);
  }

  private start(key: string, work: () => Maybe<T | Failed>, fresh: boolean, done?: (result: T | Failed) => void): void {
    const run: Run = { kept: true };
    this.running.set(key, run);
    const settle = (result: T | Failed): void => {
      if (this.running.get(key) !== run) return;
      this.running.delete(key);
      const views = this.viewsOf(key);
      if (views.length === 0) return;
      if ('error' in result) {
        // Back to what was shown before, in every panel that was waiting.
        const state = this.states.get(key);
        for (const view of views) {
          if (state) view.show(state, false);
          else view.fail(result.error);
        }
      } else {
        if (run.kept) this.states.set(key, result);
        for (const view of views) view.show(result, fresh);
      }
      done?.(result);
    };
    const result = work();
    if (isPromise(result)) for (const view of this.viewsOf(key)) view.pending();
    void after(isPromise(result) ? result.catch((e: unknown): Failed => ({ error: reason(e) })) : result, settle);
  }

  private viewsOf(key: string): View<T>[] {
    return [...(this.views.get(key) ?? [])];
  }

  /**
   * Forgets the results of the keys that start with `prefix` (all of them when it is empty). A roll on its way
   * still ends in the panels that are open, so none is left waiting, but it is not remembered.
   */
  forget(prefix = ''): void {
    for (const key of [...this.states.keys()]) if (key.startsWith(prefix)) this.states.delete(key);
    this.running.forEach((run, key) => {
      if (key.startsWith(prefix)) run.kept = false;
    });
  }

  /** Nothing is drawn any more: what is on its way is dropped. */
  stop(): void {
    this.states.clear();
    this.running.clear();
    this.views.clear();
  }
}
