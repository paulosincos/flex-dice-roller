/** A formula of narrative dice (`2g1y`) as a list, to add a die to it, to take one back and to change one into another. Pure. */
import { readContext } from 'diceglot';
import { isNarrative, narrative } from 'diceglot-narrative';
import type { Kind } from './dice/rules.ts';

/** The letter of each die. `p` is a difficulty die because no other letter here is an `a`, a `c` or a `d`. */
const LETTERS: Readonly<Record<Kind, string>> = { ability: 'g', proficiency: 'y', difficulty: 'p', challenge: 'r', boost: 'b', setback: 'k', force: 'w' };
export const KINDS = Object.keys(LETTERS) as Kind[];

type Count = [kind: Kind, count: number];

function read(formula: string): Count[] {
  if (!isNarrative(formula)) return [];
  const { tree } = narrative.read(formula, readContext());
  const counts = new Map<Kind, number>();
  if (tree.type === 'symbols') for (const { name, count } of tree.dice) counts.set(name as Kind, (counts.get(name as Kind) ?? 0) + count);
  return [...counts];
}

const write = (dice: readonly Count[]): string => dice.map(([kind, count]) => (count > 0 ? `${count}${LETTERS[kind]}` : '')).join('');

/** A number alone, which says how many dice come next. */
export const isCount = (formula: string): boolean => /^[1-9]\d{0,2}$/.test(formula);

/** The dice of `more` go with the ones of the same kind. A number alone is how many. */
export function addSymbols(formula: string, more: string): string {
  const dice = read(formula);
  const times = isCount(formula) ? Number(formula) : 1;
  for (const [kind, count] of read(more)) {
    const same = dice.find(([one]) => one === kind);
    if (same) same[1] += count;
    else dice.push([kind, count * times]);
  }
  return write(dice);
}

/** Takes the last die back. */
export function takeSymbol(formula: string): string {
  const dice = read(formula).filter(([, count]) => count > 0);
  const last = dice[dice.length - 1];
  if (last) last[1]--;
  return write(dice);
}

/** Changes a die into the better one, which goes right after it. With none to change, there is one more, as in the game. */
export function upgrade(formula: string, from: Kind, to: Kind): string {
  const dice = read(formula);
  const at = dice.findIndex(([kind, count]) => kind === from && count > 0);
  if (at < 0) return addSymbols(isCount(formula) ? '' : formula, `1${LETTERS[from]}`);
  dice[at][1]--;
  const better = dice.find(([kind]) => kind === to);
  if (better) better[1]++;
  else dice.splice(at + 1, 0, [to, 1]);
  return write(dice);
}

/** What the button of a die writes. */
export const symbolOf = (kind: Kind): string => `1${LETTERS[kind]}`;

/** The kind of the die that a button writes, when it writes only one. */
export function kindIn(written: string): Kind | null {
  const dice = read(written);
  return dice.length === 1 ? dice[0][0] : null;
}
