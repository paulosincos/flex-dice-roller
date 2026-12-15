/**
 * The highlight rule, as in Roll20: one critical die is enough. Only the kept
 * dice that make up a result count (see "Destaque" in the syntax).
 */
import type { RolledDie } from './functions/types.ts';
import type { Highlight } from './types.ts';

/** What the rule reads from a die besides the contract: the evaluator's own dice carry it. */
interface Critical {
  readonly good: boolean;
  readonly bad: boolean;
}

/** A condition on the value of a die, such as the target of `cs` or `cf`. */
export type ValueTest = (value: number) => boolean;

/**
 * Is the final value of a die a critical success (`good`) or a failure (`bad`)?
 * `cs` replaces the default success and `cf` the default failure; the default
 * is the largest or the smallest face, and a Fate die has none.
 */
export function criticalOf(
  die: Pick<RolledDie, 'value' | 'min' | 'max'>,
  fate: boolean,
  cs: readonly ValueTest[],
  cf: readonly ValueTest[],
): Critical {
  const good = cs.length > 0 ? cs.some((test) => test(die.value)) : !fate && die.value === die.max;
  const bad = cf.length > 0 ? cf.some((test) => test(die.value)) : !fate && die.value === die.min;
  return { good, bad };
}

/** Only successes give `max`, only failures give `min`, and both give `mixed`. */
export function highlightFor(good: boolean, bad: boolean): Highlight {
  if (good && bad) return 'mixed';
  if (good) return 'max';
  return bad ? 'min' : null;
}

/** The highlight a result gets from its dice. */
export function highlightOf(dice: readonly RolledDie[]): Highlight {
  let good = false;
  let bad = false;
  for (const die of dice as readonly (RolledDie & Partial<Critical>)[]) {
    if (!die.kept) continue;
    if (die.good) good = true;
    if (die.bad) bad = true;
  }
  return highlightFor(good, bad);
}

/** Two highlights set by functions, added in one operation: `min` and `max` together are `mixed`. */
export function joinHighlights(a: Highlight, b: Highlight): Highlight {
  return highlightFor(a === 'max' || a === 'mixed' || b === 'max' || b === 'mixed', a === 'min' || a === 'mixed' || b === 'min' || b === 'mixed');
}

/** A list has a highlight only when all of its items have the same one. */
export function commonHighlight(highlights: readonly Highlight[]): Highlight {
  const first = highlights[0] ?? null;
  return highlights.every((h) => h === first) ? first : null;
}
