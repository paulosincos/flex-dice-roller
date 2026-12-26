/** Which dice of a roll are thrown on the screen, read from its result. Pure, so it runs under plain Node. */
import type { DieTrace, Outcome, PartDie, RollPart, SymbolId } from 'diceglot';
import { NUMBERS } from '../coin.ts';
import type { Coin, Pictures } from '../coin.ts';
import type { DieEvent, DieType, Facts, Kind } from './rules.ts';
import type { SolidName } from './solids.ts';
import { NOWHERE, wheresOf } from './where.ts';

/** A die that crosses the screen. */
export interface Thrown {
  solid: SolidName;
  /** What each position shows, from the first; the die stops at `lands`. */
  faces: readonly Side[];
  /** A place in `faces`. */
  lands: number;
  /** It does not count: it lands dimmed. */
  dropped: boolean;
  /** 0 for the dice of the formula, and 1 for the ones that an explosion made. */
  wave: 0 | 1;
  /** What the rules of the colors look at. */
  facts: Facts;
  /** What a coin has in the place of its two texts. */
  pictures?: Pictures;
  /** It is one number with the die before it, and stays at its side. */
  joined?: true;
}

/** What a face shows: a text, or symbols. */
export type Side = string | readonly SymbolId[];

/** More dice than these are not thrown. A d100 and a d66% are one, with two solids. */
export const MAX_THROWN = 20;

const numbers = (count: number): string[] => Array.from({ length: count }, (_, i) => String(i + 1));
const NUMBERED: Record<string, { solid: SolidName; faces: string[] }> = Object.fromEntries((['d4', 'd6', 'd8', 'd10', 'd12', 'd20'] as const).map((solid) => [solid, { solid, faces: numbers(Number(solid.slice(1))) }]));
/** A Fate die is a d6 that has its three faces twice. */
const FATE = ['−', '', '+', '−', '', '+'];
const UNITS = [...'0123456789'];
const TENS = UNITS.map((unit) => `${unit}0`);
/** A die for each digit, such as the `d66%` of the Dice Roller notation: one for the tens, and then one for the units. */
const DIGITS = /^d([468])([468])%$/;
/** Any die of digits, which is one number whatever its digits are. */
const OF_DIGITS = /^d([1-9]{2,})%$/;

/** The two dice of a d100 when they are thrown apart, as `bonus(1)` does: one for the units, and many for the tens. */
const listed = (step: number): string => `d[${UNITS.map((unit) => Number(unit) * step).join(',')}]`;
const TENS_DIE = listed(10);
const UNITS_DIE = listed(1);

/** The dice of symbols, each with its solid. */
const SYMBOLS: Readonly<Partial<Record<Kind, SolidName>>> = { ability: 'd8', proficiency: 'd12', difficulty: 'd8', challenge: 'd12', boost: 'd6', setback: 'd6', force: 'd12' };

/** How many other numbers a spinner shows while it turns. */
const PASSING = 9;

/** The numbers of a die with no solid of its own, such as a d7, a `d[1,2,5]` or a `d55%`; null for a die that is not of numbers. */
function numbersOf(die: string): { low: number; high: number; at: (part: number) => number } | null {
  const plain = /^d(\d+)$/.exec(die);
  const between = (low: number, high: number) => ({ low, high, at: (part: number) => low + Math.floor(part * (high - low + 1)) });
  // Nothing is drawn in a d1.
  if (plain) return Number(plain[1]) > 1 ? between(1, Number(plain[1])) : null;
  const digits = OF_DIGITS.exec(die);
  if (digits) {
    const tops = Array.from(digits[1], Number);
    return { low: Number('1'.repeat(tops.length)), high: Number(digits[1]), at: (part) => Number(tops.map((top, i) => 1 + (Math.floor(part * 997 * (i + 1)) % top)).join('')) };
  }
  const list = /^d\[(.+)\]$/.exec(die);
  if (!list) return null;
  const all = list[1].split(',').map((one) => {
    const range = /^(-?\d+)-(-?\d+)$/.exec(one.trim());
    return range ? between(Number(range[1]), Number(range[2])) : between(Number(one), Number(one));
  });
  if (all.some(({ low, high }) => !Number.isFinite(low) || high < low)) return null;
  return { low: Math.min(...all.map(({ low }) => low)), high: Math.max(...all.map(({ high }) => high)), at: (part) => all[Math.floor(part * all.length)].at((part * all.length) % 1) };
}

/** The symbols of each face of a die of symbols. */
export type SymbolFaces = (kind: string) => readonly (readonly SymbolId[])[];

const has = (object: object, key: string): boolean => Object.keys(object).includes(key);

/** One throw of a die as solids; null when it has none. */
function solidsOf(die: string, face: number, { events, where, ...rest }: Pick<Thrown, 'dropped' | 'wave'> & Pick<Facts, 'events' | 'where'>, symbols: SymbolFaces, coin: Coin): Thrown[] | null {
  const typed = (type: DieType | Kind, shown: number, low: number, high: number) => ({ ...rest, facts: { die: type, face: shown, low, high, events, where } });
  const numbered = (type: string, shown: number) => ({ ...typed(type as DieType, shown, 1, NUMBERED[type].faces.length), ...NUMBERED[type], lands: shown - 1 });
  if (has(NUMBERED, die)) return [numbered(die, face)];
  if (die === 'd2') return [{ ...typed('d2', face, 1, 2), solid: 'coin', faces: [coin[0], coin[1]], lands: face - 1, ...(coin[2] === 'heads' || coin[2] === 'tails' ? { pictures: coin[2] } : {}) }];
  // The coin of Foundry VTT, which counts the heads.
  if (die === 'd[0-1]') return [{ ...typed('d2', face, 0, 1), solid: 'coin', faces: ['0', '1'], lands: face }];
  if (die === 'dF') return [{ ...typed('dF', face, -1, 1), solid: 'd6', faces: FATE, lands: face + 1 }];
  if (die === 'd100') return [{ ...typed('d100', face, 1, 100), solid: 'd10', faces: TENS, lands: Math.floor((face % 100) / 10) }, { ...typed('d100', face, 1, 100), solid: 'd10', faces: UNITS, lands: face % 10, joined: true }];
  // The number they make together is put by `percentile`.
  if (die === TENS_DIE) return [{ ...typed('d100', face, 1, 100), solid: 'd10', faces: TENS, lands: face / 10 }];
  if (die === UNITS_DIE) return [{ ...typed('d100', face, 1, 100), solid: 'd10', faces: UNITS, lands: face, joined: true }];
  const digits = DIGITS.exec(die);
  if (digits) return [numbered(`d${digits[1]}`, Math.floor(face / 10)), { ...numbered(`d${digits[2]}`, face % 10), joined: true }];
  const symbol = SYMBOLS[die as Kind];
  if (symbol) return [{ ...typed(die as Kind, face, 1, symbols(die).length), solid: symbol, faces: symbols(die), lands: face - 1 }];
  const own = numbersOf(die);
  // The first face is the result, and the others pass while it turns.
  if (own) return [{ ...typed('other', face, own.low, own.high), solid: 'spinner', faces: [String(face), ...Array.from({ length: PASSING }, (_, i) => String(own.at((i * 0.618 + 0.3) % 1)))], lands: 0 }];
  return null;
}

/**
 * The tens and the units of a `bonus` or a `penalty`, with the die of the units in the end: each of the tens is a d100
 * with it, and the one that counts goes to its side.
 */
function percentile(dice: readonly Thrown[]): Thrown[] {
  const units = dice[dice.length - 1];
  const whole = (tens: number): number => tens * 10 + units.lands || 100;
  const kept = dice.find((die) => die !== units && !die.dropped);
  const tens = dice.filter((die) => die !== units && die !== kept);
  return [...tens, ...(kept ? [kept, units] : [units])].map((die) => ({ ...die, facts: { ...die.facts, face: whole((die === units ? (kept ?? units) : die).lands) } }));
}

/** What happened to a throw of a die. `born` says if an explosion made it, and `exploded` if it made another one. */
function eventsOf(die: DieTrace | undefined, born: boolean, exploded: boolean): DieEvent[] {
  const is: Partial<Record<DieEvent, boolean>> = {
    born,
    exploded,
    rerolled: die?.rerolled,
    dropped: die?.kept === false,
    success: die?.success,
    failure: die?.failure,
    critical: die?.criticalSuccess,
    criticalFailure: die?.criticalFailure,
    matched: die?.matched,
    unique: die?.unique,
  };
  return (Object.keys(is) as DieEvent[]).filter((event) => is[event]);
}

/** What an edit had before it: only what is new is thrown. */
export interface Before {
  parts: readonly RollPart[];
  /** For dice of symbols, which have no numbers of their own: which ones are new, in the order of the roll. */
  fresh: readonly boolean[] | null;
}

/**
 * The dice to throw for a roll, all of them or none: null when there are too many, when one of them has no solid, or when
 * nothing was thrown.
 */
export function thrownOf(outcome: Pick<Outcome, 'dice' | 'trace' | 'formula' | 'texts' | 'notation'>, parts: readonly RollPart[] | null, symbols: SymbolFaces, before: Before | null = null, coin: Coin = NUMBERS): Thrown[] | null {
  if (!parts) return null;
  const old = new Map<number, number>();
  const remember = ({ thrownIds, rolls }: Pick<PartDie, 'thrownIds' | 'rolls'>) => thrownIds.forEach((id) => old.set(id, rolls.length));
  for (const part of before?.parts ?? [])
    for (const die of part.dice ?? []) {
      remember(die);
      die.explosions.forEach(remember);
    }
  const traces = new Map(outcome.dice.map((die) => [die.id, die]));
  const wheres = wheresOf(outcome);
  const out: Thrown[] = [];
  let count = 0;
  let at = 0;
  /** Where the tens of a d100 thrown apart start in `out`. */
  let tens = -1;
  for (const part of parts) {
    for (const die of part.dice ?? []) {
      const fresh = before === null || (before.fresh ? before.fresh[at] === true : null);
      at++;
      const chain = [die, ...die.explosions];
      for (const [first, { id, rolls, thrownIds }] of chain.entries()) {
        // The explosions of a `!!` are all in the first die, and only it is in the result.
        const own = traces.get(id);
        const trace = own ?? traces.get(die.id);
        const last = first === chain.length - 1;
        // A `!!` adds many throws in one die. In any other, only the last face counts: the ones before it were rolled again.
        const many = OF_DIGITS.test(die.die) ? 1 : Math.max(1, thrownIds.length);
        if (rolls.length < many) return null;
        for (const [i, face] of rolls.slice(-many).entries()) {
          const number = thrownIds[i];
          const isNew = fresh ?? (number === undefined || !old.has(number) || old.get(number) !== rolls.length);
          if (!isNew) continue;
          const wave = first > 0 || i > 0 ? 1 : 0;
          const joins = many > 1 || !own || (!last && !traces.has(chain[first + 1].id));
          const exploded = joins ? !last || i < many - 1 : own.exploded;
          const solids = solidsOf(die.die, face, { dropped: trace?.kept === false, wave, events: eventsOf(trace, wave === 1, exploded), where: wheres.get(id) ?? wheres.get(die.id) ?? NOWHERE }, symbols, coin);
          if (!solids || ++count > MAX_THROWN) return null;
          if (die.die === TENS_DIE && tens < 0) tens = out.length;
          out.push(...solids);
          if (die.die !== UNITS_DIE || tens < 0) continue;
          out.push(...percentile(out.splice(tens)));
          tens = -1;
        }
      }
    }
  }
  return out.length > 0 ? out : null;
}
