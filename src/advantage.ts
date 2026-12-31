/** Advantage and disadvantage on the first d20 of a formula. Pure, so it runs under plain Node. */

import type { NotationName } from './engine.ts';

export type Advantage = 'advantage' | 'disadvantage';

export interface D20 {
  /** What the formula already has. */
  has: Advantage | null;
  /** The formula with the d20 rolled with `to`, or alone when it is null. */
  with: (to: Advantage | null) => string;
}

/** A d20 alone, or two of them with the highest or the lowest kept; with nothing joined to it that changes it. */
const FIRST = /(^|[^\w.)\]}])(1?d20|2d20(?:kh?1?|dl1?|kl1?|dh1?))(?![\w!<>=.%([])/i;

/** How a d20 with an advantage is written. */
export const WRITTEN: Readonly<Record<Advantage, string>> = { advantage: '2d20kh1', disadvantage: '2d20kl1' };

/** The first d20 of the formula that takes an advantage, or null. In Avrae, `2d20k1` keeps the dice that are 1. */
export function firstD20(formula: string, notation?: NotationName): D20 | null {
  // A label, a table and an inline roll are not looked into; what takes their place has the same length.
  const plain = formula.replace(/\[\[.*?\]\]|\[[^\]]*\]/g, (text) => (text.startsWith('[[') ? 'x' : ' ').repeat(text.length));
  const m = FIRST.exec(plain);
  if (!m || (notation === 'avrae' && /k1?$/i.test(m[2]))) return null;
  const from = m.index + m[1].length;
  const die = m[2].toLowerCase();
  const has = !die.startsWith('2') ? null : /k(?:h|1|$)|dl/.test(die) ? 'advantage' : 'disadvantage';
  return { has, with: (to) => formula.slice(0, from) + (to ? WRITTEN[to] : '1d20') + formula.slice(from + die.length) };
}
