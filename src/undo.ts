/** Taking back a text that was written into a note. Pure, so it runs under plain Node. */

/** A text put in the place of another one. `at` is where it starts, in the note as it was right after. */
export interface Edit {
  at: number;
  written: string;
  original: string;
  /** What was on each side of it, which tells it from an equal text. */
  around?: { before: string; after: string };
}

/** How much of each side is kept. */
const SIDE = 20;
/** The start and the end of a note are a part of its sides too. */
const EDGE = '\u0000';

const sidesOf = (text: string, from: number, to: number) => {
  const whole = EDGE + text + EDGE;
  return { before: whole.slice(Math.max(0, from + 1 - SIDE), from + 1), after: whole.slice(to + 1, to + 1 + SIDE) };
};

/** How many characters next to a text are the same in two places. */
function alike(a: { before: string; after: string }, b: { before: string; after: string }): number {
  let before = 0;
  while (before < Math.min(a.before.length, b.before.length) && a.before[a.before.length - 1 - before] === b.before[b.before.length - 1 - before]) before++;
  let after = 0;
  while (after < Math.min(a.after.length, b.after.length) && a.after[after] === b.after[after]) after++;
  return before + after;
}

export interface Change {
  from: number;
  to: number;
  text: string;
}

/**
 * The changes that take `edits` back in `text`, or null when the note has something else in those places now.
 * What was typed above them since then moves them all together.
 */
export function undoChanges(text: string, edits: readonly Edit[]): Change[] | null {
  if (edits.length === 0) return null;
  const at = (shift: number): Change[] | null => {
    const changes: Change[] = [];
    for (const { at: start, written, original } of edits) {
      const from = start + shift;
      if (from < 0 || !text.startsWith(written, from)) return null;
      changes.push({ from, to: from + written.length, text: original });
    }
    return changes;
  };
  const [first] = edits;
  if (first.written === '') return at(0);
  const places: number[] = [];
  for (let i = text.indexOf(first.written); i >= 0; i = text.indexOf(first.written, i + 1)) places.push(i - first.at);
  // The same result may be written twice in a note, and a short one is also a part of other texts: the one with the same
  // sides, and then the nearest one.
  const found = places.flatMap((shift) => {
    const changes = at(shift);
    if (!changes) return [];
    const [{ from, to }] = changes;
    return [{ shift, changes, like: first.around ? alike(first.around, sidesOf(text, from, to)) : 0 }];
  });
  found.sort((a, b) => b.like - a.like || Math.abs(a.shift) - Math.abs(b.shift));
  // Nothing around it is as it was, so any of them could be the one.
  if (found.length > 1 && first.around && found[0].like === 0) return null;
  return found.length > 0 ? found[0].changes : null;
}

/** `text` with the changes, which are in order and do not touch each other. */
export function applyChanges(text: string, changes: readonly Change[]): string {
  return [...changes].reverse().reduce((out, { from, to, text: put }) => out.slice(0, from) + put + out.slice(to), text);
}

/** Where each change ends up, to be able to take it back. */
export function editsOf(text: string, changes: readonly Change[]): Edit[] {
  const made = applyChanges(text, changes);
  let shift = 0;
  return changes.map(({ from, to, text: written }) => {
    const at = from + shift;
    shift += written.length - (to - from);
    return { at, written, original: text.slice(from, to), around: sidesOf(made, at, at + written.length) };
  });
}
