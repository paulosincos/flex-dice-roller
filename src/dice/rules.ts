/**
 * The colors of the 3D dice. Every die has the default color, and then a list of rules that a person writes, from the
 * weakest: the last one whose conditions are all true for a die gives its color.
 *
 * To let a rule look at something new: add it to `Facts` or to `Where`, to `matches`, and to `CHOICES`, with its name in
 * the texts. Pure.
 */
import { farFrom, hexColor, hexText } from './color.ts';
import type { Color } from './color.ts';
import { MODIFIERS } from './where.ts';
import type { Modifier, Where } from './where.ts';

/** `other` is any die with no solid of its own, such as a d7. */
export const DICE = ['d2', 'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'dF', 'other'] as const;
export type DieType = (typeof DICE)[number];
/** The dice of symbols. Their colors have a meaning in the game, so no rule paints them. */
export type Kind = 'ability' | 'proficiency' | 'difficulty' | 'challenge' | 'boost' | 'setback' | 'force';

/** What happened to a die. `born`: an explosion made it. */
export const EVENTS = ['born', 'exploded', 'rerolled', 'dropped', 'success', 'failure', 'critical', 'criticalFailure', 'matched', 'unique'] as const;
export type DieEvent = (typeof EVENTS)[number];

/** All that a rule can look at in a die. */
export interface Facts {
  die: DieType | Kind;
  /** The face it shows, and the ones it can show. A d100 is one die in two solids. */
  face: number;
  low: number;
  high: number;
  events: readonly DieEvent[];
  where: Where;
}

export const FACES = ['highest', 'lowest', 'is', 'atLeast', 'atMost'] as const;
export const PLACES = ['group', 'inline', 'minus', 'table'] as const;
export const FUNCTIONS = ['wild', 'hunger', 'bonus', 'penalty', 'max', 'min', 'repeat', 'each', 'floor', 'ceil', 'round', 'abs'] as const;

/**
 * One condition of a rule. `number` is the face, for the ones that need it, or the part of the function: from 1, or
 * from -1 when it is counted from the end; with none, any part.
 */
export interface Condition {
  what: 'die' | 'face' | 'function' | 'label' | 'formula' | 'place' | 'modifier' | 'event';
  value: string;
  number?: number;
}

/** What each condition can be; null when the person writes it. */
export const CHOICES: Readonly<Record<Condition['what'], readonly string[] | null>> = { die: DICE, face: FACES, function: FUNCTIONS, label: null, formula: null, place: PLACES, modifier: MODIFIERS, event: EVENTS };

export interface Rule {
  /** `d2`, `hunger`, `exploding` and `wild` are the rules that come with the plugin, which have a color when nobody chose one. */
  id: string;
  /** Empty: the rule is called by its conditions. */
  name: string;
  /** `#rrggbb`, or empty when nobody chose it. */
  color: string;
  /** All of them have to be true. */
  when: Condition[];
}

/** The most conditions of a rule. */
export const MOST = 3;

/** What a person chose in the settings. */
export interface Chosen {
  /** The color of every die, before the rules; empty for the one of the theme. */
  diceColor: string;
  /** From the weakest. */
  diceRules: readonly Rule[];
  /** The shape of the flame of a die that exploded, in a square of 24; with none, nothing marks it. */
  flame?: Path2D | null;
}

/** Gives the color of a CSS variable, or null when the theme does not have it. */
export type ReadColor = (variable: string) => Color | null;

const ORANGE: Color = [240, 130, 20];
const BLUE: Color = [40, 120, 225];
const GREEN: Color = [35, 155, 90];
const PINK: Color = [215, 50, 140];
const RED: Color = [200, 40, 40];
const YELLOW: Color = [225, 190, 40];
const CYAN: Color = [30, 160, 175];
const GOLD: Color = [214, 172, 48];
const SILVER: Color = [168, 174, 184];

const KINDS: Readonly<Record<Kind, Color>> = {
  ability: [63, 155, 70],
  proficiency: [224, 185, 43],
  difficulty: [91, 58, 148],
  challenge: [184, 41, 47],
  boost: [121, 183, 221],
  setback: [38, 38, 43],
  force: [236, 236, 236],
};

/** The color of a coin, the weakest rule. */
const coinRule = (): Rule => ({ id: 'd2', name: '', color: '', when: [{ what: 'die', value: 'd2' }] });
/** The Hunger dice of Vampire. They are the second part: a third one is the difficulty. */
const hungerRule = (): Rule => ({ id: 'hunger', name: '', color: '', when: [{ what: 'function', value: 'hunger', number: 2 }] });
/** The wild die is the last part, however many the function has. */
const LAST_PART: Condition = { what: 'function', value: 'wild', number: -1 };

/** The rules that come with the plugin. */
export const defaultRules = (): Rule[] => [
  coinRule(),
  hungerRule(),
  { id: 'exploding', name: '', color: '', when: [{ what: 'event', value: 'born' }] },
  { id: 'wild', name: '', color: '', when: [{ ...LAST_PART }] },
];

/** The colors of the rules that come with the plugin, when nobody chose one. */
const AUTOMATIC: Readonly<Record<string, (chosen: Chosen, read: ReadColor) => Color>> = {
  d2: (chosen, read) => farFrom([baseColor(chosen, read)], [GOLD, SILVER]),
  hunger: (chosen, read) => farFrom([baseColor(chosen, read)], [RED, BLUE]),
  exploding: (chosen, read) => farFrom([baseColor(chosen, read)], [ORANGE, BLUE]),
  wild: (chosen, read) => {
    const exploding = chosen.diceRules.find(({ id }) => id === 'exploding');
    return farFrom([baseColor(chosen, read), (exploding && ruleColor(exploding, chosen, read)) ?? ORANGE], [GREEN, PINK]);
  },
};

export const isAutomatic = ({ id }: Pick<Rule, 'id'>): boolean => Object.keys(AUTOMATIC).includes(id);

/** The CSS variables of the dice: the one of every die, and one for each type and for each rule of the plugin. */
export const BASE = '--flex-dice-roller-dice';
const variableOf = (name: string): string => `${BASE}-${name.toLowerCase()}`;
export const VARIABLES: readonly string[] = [BASE, ...new Set([...DICE, ...Object.keys(AUTOMATIC), ...Object.keys(KINDS)].map(variableOf))];

/** The color of a die before the rules. */
export function baseColor({ diceColor }: Pick<Chosen, 'diceColor'>, read: ReadColor, die?: DieType): Color {
  if (diceColor) return hexColor(diceColor);
  return (die && read(variableOf(die))) ?? read(BASE) ?? read('--interactive-accent') ?? [120, 82, 238];
}

/** The color of a rule: chosen, of the theme, or automatic. Null when it has none, and then it paints nothing. */
export function ruleColor(rule: Rule, chosen: Chosen, read: ReadColor): Color | null {
  if (rule.color) return hexColor(rule.color);
  return isAutomatic(rule) ? (read(variableOf(rule.id)) ?? AUTOMATIC[rule.id](chosen, read)) : null;
}

/** Does it tell something of the result? Its color waits for the die to stop, or it would say it before. */
export const isLate = ({ what, value }: Condition): boolean => what === 'face' || (what === 'event' && value !== 'born');

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export function matches({ what, value, number }: Condition, { die, face, low, high, events, where }: Facts): boolean {
  switch (what) {
    case 'die':
      return die === value;
    case 'face':
      if (value === 'highest') return face === high;
      if (value === 'lowest') return face === low;
      if (number === undefined) return false;
      return value === 'atLeast' ? face >= number : value === 'atMost' ? face <= number : face === number;
    case 'function':
      return where.functions.some((one) => one.name === value && (number === undefined || (one.argument > 0 && one.argument === (number < 0 ? one.arguments + 1 + number : number))));
    case 'label':
      return where.labels.some((label) => same(label, value));
    case 'formula':
      return where.names.includes(value);
    case 'place':
      return where[value as (typeof PLACES)[number]];
    case 'modifier':
      return where.modifiers.includes(value as Modifier);
    case 'event':
      return events.includes(value as DieEvent);
  }
}

/** The color of a die of symbols for a style: the one of the theme, or the one of the game. */
export const kindStyle = (kind: Kind): string => `var(${variableOf(kind)}, ${hexText(KINDS[kind])})`;

const isKind = (die: string): die is Kind => Object.keys(KINDS).includes(die);

/** The rule that paints a die, in the air or when it stopped; null when none does. */
export function ruleOf(facts: Facts, { diceRules }: Pick<Chosen, 'diceRules'>, stopped = true): Rule | null {
  if (isKind(facts.die)) return null;
  const fits = diceRules.filter((rule) => (rule.color !== '' || isAutomatic(rule)) && rule.when.length > 0 && rule.when.every((condition) => (stopped || !isLate(condition)) && matches(condition, facts)));
  return fits[fits.length - 1] ?? null;
}

/** The color of a die, in the air or when it stopped. */
export function colorOf(facts: Facts, chosen: Chosen, read: ReadColor, stopped = true): Color {
  const { die } = facts;
  if (isKind(die)) return read(variableOf(die)) ?? KINDS[die];
  const rule = ruleOf(facts, chosen, stopped);
  return (rule && ruleColor(rule, chosen, read)) ?? baseColor(chosen, read, die);
}

/** A color for a new rule, far from the ones already there. The one of Hunger is only seen in its own rolls, and leaves its red for others. */
export const freshColor = (chosen: Chosen, read: ReadColor): Color => farFrom([baseColor(chosen, read), ...chosen.diceRules.filter(({ id }) => id !== 'hunger').map((rule) => ruleColor(rule, chosen, read)).filter((color): color is Color => color !== null)], [RED, BLUE, YELLOW, PINK, CYAN, GREEN, ORANGE]);

// ── What was saved ─────────────────────────────────────────────────────

/** Is something missing in it, so it can never be true? */
export function isComplete({ what, value, number }: Condition): boolean {
  if (value.trim() === '') return false;
  if (what === 'function') return number === undefined || (Number.isInteger(number) && number !== 0);
  return what !== 'face' || value === 'highest' || value === 'lowest' || Number.isInteger(number);
}

function readCondition(saved: unknown): Condition | null {
  const { what, value, number } = (saved ?? {}) as Partial<Record<keyof Condition, unknown>>;
  if (typeof what !== 'string' || typeof value !== 'string' || !Object.keys(CHOICES).includes(what)) return null;
  const known = CHOICES[what as Condition['what']];
  if (known && !known.includes(value)) return null;
  const condition: Condition = { what: what as Condition['what'], value, ...(Number.isInteger(number) ? { number: number as number } : {}) };
  return isComplete(condition) ? condition : null;
}

/**
 * The rules that were saved, by settings of this `version`. With none ever saved, the ones of the plugin; a rule that
 * cannot be read goes away.
 */
export function readRules(saved: unknown, version = Infinity): Rule[] {
  if (!Array.isArray(saved)) return defaultRules();
  const rules = readList(saved, version);
  // The coin came with 1.0.0-beta.11. From then on, who takes its rule out has none.
  const known = version >= 5 || rules.some(({ id, when }) => id === 'd2' || when.some(({ what, value }) => what === 'die' && value === 'd2'));
  const all = known ? rules : [coinRule(), ...rules];
  // The one of Hunger came with the version 6. It is weak too, so a rule of a person for the d10 still wins.
  if (version >= 6 || all.some(({ id }) => id === 'hunger')) return all;
  const at = all[0]?.id === 'd2' ? 1 : 0;
  return [...all.slice(0, at), hungerRule(), ...all.slice(at)];
}

function readList(saved: unknown[], version: number): Rule[] {
  const list = saved;
  const colorIn = (value: unknown): string => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '');
  // 1.0.0-beta.2 had one for each type of die, most of them with no color.
  if (list.some((one) => typeof (one as { role?: unknown } | null)?.role === 'string')) {
    return (list as ({ role?: string; color?: unknown } | null)[]).flatMap((one) => {
      const color = colorIn(one?.color);
      const role = one?.role ?? '';
      const own = defaultRules().find(({ id }) => id === role);
      if (own) return [{ ...own, color }];
      return color && (DICE as readonly string[]).includes(role) ? [{ id: role, name: '', color, when: [{ what: 'die' as const, value: role }] }] : [];
    });
  }
  const seen = new Set<string>();
  return list.flatMap((one) => {
    const { id, name, color, when } = (one ?? {}) as Partial<Record<keyof Rule, unknown>>;
    if (typeof id !== 'string' || id === '' || seen.has(id) || !Array.isArray(when)) return [];
    const conditions = when.map(readCondition);
    // Without one of its conditions a rule would paint more dice than it was made for.
    if (conditions.length === 0 || conditions.length > MOST || conditions.includes(null)) return [];
    seen.add(id);
    // Up to 1.0.0-beta.3 the rule of the wild die was of the second part, which is the last one.
    const old = version < 4 && id === 'wild' && JSON.stringify(conditions) === JSON.stringify([{ what: 'function', value: 'wild', number: 2 }]);
    return [{ id, name: typeof name === 'string' ? name : '', color: colorIn(color), when: old ? [{ ...LAST_PART }] : (conditions as Condition[]) }];
  });
}

/** Are these the rules of the plugin, as they come? */
export const areDefault = (rules: readonly Rule[]): boolean => JSON.stringify(rules) === JSON.stringify(defaultRules());
