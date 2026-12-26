/** The saved formulas of Dice Roller and Dice Rolls, read from their data files. */
import { isName } from 'diceglot';
import { isNarrative } from 'diceglot-narrative';
import { markedNotation, markerOf } from './engine.ts';
import { isObject } from './history.ts';
import { splitFlags } from './links.ts';

/** Those plugins read it with the Dice Roller notation, so it says so. Narrative dice need no marker. */
function withMarker(text: string): string {
  const [formula, ...flags] = splitFlags(text);
  const marked = flags.some((flag) => markedNotation(flag.trim().toLowerCase()) !== null);
  return marked || isNarrative(formula.trim()) ? text : text + markerOf('obsidiandiceroller');
}

/** The formulas of these data files, by name. A name that is in several has the formula of the last one. */
export function formulasOf(raws: readonly unknown[]): Record<string, string> {
  const found = new Map<string, string>();
  for (const raw of raws) {
    if (!isObject(raw) || !isObject(raw.formulas)) continue;
    for (const [key, value] of Object.entries(raw.formulas)) {
      const name = key.trim();
      const formula = typeof value === 'string' ? value.trim() : '';
      if (formula !== '' && isName(name)) found.set(name, withMarker(formula));
    }
  }
  return Object.fromEntries(found);
}
