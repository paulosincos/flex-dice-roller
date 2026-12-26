/**
 * The formula in the header of a table (`2d6+1`). A header has no notation of its own, so it takes only what every
 * notation reads in the same way: dice, whole numbers, `+`, `-`, `*` and parentheses. A modifier, such as `kh1` or `!`,
 * can be another thing in another notation, so none is accepted. Pure.
 */
import { check } from 'diceglot';
import { notationChoice } from './engine.ts';

const TERM = String.raw`(?:\d*d(?:\d+|%)|\d+)`;
const SHAPE = new RegExp(`^[-(]*${TERM}\\)*(?:[-+*][-(]*${TERM}\\)*)*$`);

/** The formula of a header, with nothing left out (`D6 + 1` is `1d6+1`), or null when it is not one with dice. */
export function headerFormula(header: string): string | null {
  const text = header.trim().toLowerCase().replace(/\s*([-+*()])\s*/g, '$1');
  if (!text.includes('d') || !SHAPE.test(text)) return null;
  // The count is written, because the settings can change the one of a die without it.
  const formula = text.replace(/(\d*)d(\d+|%)/g, (_, count: string, faces: string) => `${count || '1'}d${faces === '%' ? '100' : faces}`);
  return check(formula, { notation: notationChoice('obsidiandiceroller') }).ok ? formula : null;
}
