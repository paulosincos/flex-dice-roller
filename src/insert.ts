/** What goes in a note when a person asks for a new roll, and where the cursor goes. Pure. */
import { escapeInTable } from './notation.ts';

const START = '`dice: ';
/** The formula of a roll with nothing selected, to be typed over. */
const EXAMPLE = '1d20';

export interface NewRoll {
  /** Where the text goes, up to the end of what was selected. */
  from: number;
  text: string;
  /** What is selected then, from the start of the text. */
  select: [from: number, to: number];
}

/** A roll of what is selected in the note, from `from` to `to`. */
export function newRoll(note: string, from: number, to: number): NewRoll {
  const chosen = note.slice(from, to).trim();
  // A code has only one line, so several ones stay as they are and the roll goes after them.
  const several = chosen.includes('\n');
  const at = several ? to : from;
  const formula = several ? '' : chosen;
  const code = `${START}${formula || EXAMPLE}\``;
  const text = escapeInTable(code, note.split('\n'), note.slice(0, at).split('\n').length - 1);
  return { from: at, text, select: formula === '' ? [START.length, START.length + EXAMPLE.length] : [text.length, text.length] };
}

export interface Position {
  line: number;
  ch: number;
}

/** Where a text ends, in the note that has it from `start` on. */
export function endOf(start: Position, text: string): Position {
  const lines = text.split('\n');
  const { length } = lines[lines.length - 1];
  return lines.length === 1 ? { line: start.line, ch: start.ch + length } : { line: start.line + lines.length - 1, ch: length };
}
