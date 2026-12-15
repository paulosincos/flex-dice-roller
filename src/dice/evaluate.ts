/**
 * Rolls a formula of the new engine: the tree from the parser becomes an
 * `Outcome`. The random source is injected, every draw counts toward a global
 * limit, and the breakdown is only put together at the end, because a group or
 * a function may still discard a die after it was rolled.
 */
import { formatNumber } from '../format.ts';
import { t } from '../i18n.ts';
import type { BinaryOp, Comparison, Modifier, Node, Target } from './ast.ts';
import { DiceError } from './errors.ts';
import { BUILT_IN } from './functions/registry.ts';
import type { FunctionArg, FunctionContext, RollFunction, RolledDie, RolledItem } from './functions/types.ts';
import { commonHighlight, criticalOf, highlightOf, joinHighlights } from './highlight.ts';
import type { ValueTest } from './highlight.ts';
import { parse } from './parser.ts';
import type { Highlight, ItemValue, LegacyBridge, Link, Outcome, ResultItem, RollRequest, Shared } from './types.ts';

/** Dice drawn in one roll, with explosions, rerolls and saved formulas. */
export const MAX_DICE = 10_000;
/** Results in one list. */
export const MAX_RESULTS = 100;
/** Saved formulas inside saved formulas. */
export const MAX_NAME_DEPTH = 10;

/** What the evaluator reads of the request: the engine is already decided. */
export type EvalRequest = Omit<RollRequest, 'engine'>;

// The types of the design: they do not leave the engine.

interface Die extends RolledDie {
  value: number; // the contract only reads it; the engine changes it
  natural: number;
  kept: boolean;
  extra: boolean; // came from the explosion of the die before it
  marks: string; // 'r', '!', 'd', '*', '-', 'm', in the order they happen
  good: boolean; // critical success, by cs or by the largest face
  bad: boolean; // critical failure, by cf or by the smallest face
}

interface Evaluated {
  /** 1 = a plain number; 2 or more = a list. */
  items: RolledItem[];
  /** How to redo the calculation after a group changes the dice. null in a list. */
  pool: Pool | null;
  /** The kept elements of a group, for each(). */
  elements?: RolledItem[];
  /** The text of the result is a calculation (`a+b`, a sign): a saved formula that gives it goes in parentheses. */
  compound?: boolean;
}

/** What a group compares, keeps and discards: a die, or a whole inner group. */
interface Unit {
  value: number; // the value of the die, or the total of the inner group
  kept: boolean;
  dice: Die[]; // one die, or all the dice of the inner group
}

interface Pool {
  /** One list per written die or inner group, in the order they were rolled. */
  terms: Unit[][];
  /** Redoes the calculation with the kept units. With `one`, every term is worth only the value of that unit. */
  total(one?: Unit): number;
  /** For each(): only added dice, a value without dice of its own, or neither. */
  parts: 'dice' | 'value' | null;
}

/** A piece of the breakdown: the text that replaces `start..end` of the formula, put together at the end. */
interface Snippet {
  start: number;
  end: number;
  text: () => string;
}

/** What the whole roll shares. */
interface Run {
  readonly random: () => number;
  readonly average: boolean;
  readonly request: EvalRequest;
  /** The dice drawn so far, shared with the roll around this one. */
  readonly shared: Shared;
  /** How to roll a saved formula of the legacy engine; absent when there is none. */
  readonly bridge: LegacyBridge | undefined;
  notes: string[];
  /** Saved formulas inside saved formulas. */
  nameDepth: number;
}

/** Where a node writes its snippets: each argument that is rolled again has a list of its own. */
interface Scope {
  readonly run: Run;
  /** The text the positions of the nodes refer to: the formula, or the saved formula being read. */
  readonly text: string;
  readonly snippets: Snippet[];
}

type DiceNode = Extract<Node, { type: 'dice' }>;

// Numbers and arithmetic

const numberValue = (value: number): ItemValue => ({ kind: 'number', value });

/** The number of a result; anything else cannot be used in a calculation. */
function numeric(item: RolledItem): number {
  if (item.value.kind !== 'number') throw new DiceError(t('error.notNumber'));
  return item.value.value;
}

function arith(op: BinaryOp, a: number, b: number): number {
  let result: number;
  switch (op) {
    case '+':
      result = a + b;
      break;
    case '-':
      result = a - b;
      break;
    case '*':
      result = a * b;
      break;
    case '/':
      if (b === 0) throw new DiceError(t('error.divZero'));
      result = a / b;
      break;
    case '%':
      if (b === 0) throw new DiceError(t('error.divZero'));
      result = a % b;
      break;
    default:
      result = Math.pow(a, b);
  }
  if (!Number.isFinite(result)) throw new DiceError(t('error.notFinite'));
  return result;
}

/** A value for a place that takes a single number: a quantity, faces or a target. Its dice stay out of the result. */
function numberOf(node: Node, scope: Scope): number {
  const { items } = evaluate(node, { run: scope.run, text: scope.text, snippets: [] });
  if (items.length !== 1) throw new DiceError(t('error.listHere'));
  return numeric(items[0]);
}

function plainNumber(value: number): Evaluated {
  return {
    items: [{ value: numberValue(value), dice: [] }],
    pool: { terms: [], total: () => value, parts: 'value' },
  };
}

// Conditions

/** A condition with its target already rolled. `>` and `<` include the target, like `>=` and `<=`. */
interface Cond {
  op: Comparison;
  value: number;
}

function matches(cond: Cond, value: number): boolean {
  if (cond.op === '=') return value === cond.value;
  return cond.op === '<' || cond.op === '<=' ? value <= cond.value : value >= cond.value;
}

const condOf = (target: Target, scope: Scope): Cond => ({ op: target.op, value: numberOf(target.value, scope) });

// The nodes

/** `alone`: nothing around the node needs it to be a single value, so a saved formula needs no parentheses. */
function evaluate(node: Node, scope: Scope, alone = false): Evaluated {
  switch (node.type) {
    case 'number':
      return plainNumber(node.value);
    case 'paren':
      return { ...evaluate(node.expr, scope, true), compound: false };
    case 'negate':
      return negate(node, scope);
    case 'binary':
      return binary(node, scope);
    case 'dice':
      return rollDice(node, scope);
    case 'group':
      return rollGroup(node, scope);
    case 'name':
      return rollName(node, scope, alone);
    default:
      return call(node, scope);
  }
}

function negate(node: Extract<Node, { type: 'negate' }>, scope: Scope): Evaluated {
  const inner = evaluate(node.expr, scope);
  if (node.sign === '+') return inner;
  const pool = inner.pool;
  return {
    compound: true,
    items: inner.items.map((item) => ({ ...item, value: numberValue(-numeric(item)) })),
    pool: pool && { terms: pool.terms, total: (one) => -pool.total(one), parts: pool.parts === 'value' ? 'value' : null },
  };
}

function binary(node: Extract<Node, { type: 'binary' }>, scope: Scope): Evaluated {
  const left = evaluate(node.left, scope);
  const right = evaluate(node.right, scope);
  const { op } = node;
  const a = left.items;
  const b = right.items;
  if (a.length !== b.length && a.length !== 1 && b.length !== 1) {
    throw new DiceError(t('error.listSizes', { a: a.length, b: b.length }));
  }
  // A list with a number (a list of one) pairs the number with every result; two lists pair one by one.
  const items: RolledItem[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[a.length === 1 ? 0 : i];
    const y = b[b.length === 1 ? 0 : i];
    const item: RolledItem = { value: numberValue(arith(op, numeric(x), numeric(y))), dice: [...x.dice, ...y.dice] };
    const label = x.label ?? y.label;
    if (label !== undefined) item.label = label;
    // A function may set the highlight; then only those marks count, and not the dice.
    if (x.highlight !== undefined || y.highlight !== undefined) item.highlight = joinHighlights(x.highlight ?? null, y.highlight ?? null);
    items.push(item);
  }
  const l = left.pool;
  const r = right.pool;
  if (!l || !r) return { items, pool: null, compound: true };
  let parts: Pool['parts'] = null;
  if (l.parts === 'value' && r.parts === 'value') parts = 'value';
  else if (op === '+' && l.parts === 'dice' && r.parts === 'dice') parts = 'dice';
  return { items, pool: { terms: [...l.terms, ...r.terms], total: (one) => arith(op, l.total(one), r.total(one)), parts }, compound: true };
}

// Dice

/** The modifiers of a die with their targets rolled, in the order the die needs them. */
interface Plan {
  explode: { mode: '!' | '!!' | '!p'; cond: Cond } | null;
  rerolls: { once: boolean; cond: Cond }[];
  cs: Cond[];
  cf: Cond[];
}

/** Dice in order of value, the first one written first among equals. */
function ranked<T extends { value: number }>(dice: readonly T[], order: 'asc' | 'desc'): T[] {
  const index = new Map(dice.map((die, i) => [die, i] as const));
  const sign = order === 'asc' ? 1 : -1;
  return [...dice].sort((x, y) => sign * (x.value - y.value) || (index.get(x) ?? 0) - (index.get(y) ?? 0));
}

/** A die that was rerolled once or many times shows a single 'r'. */
function markRerolled(die: Die): void {
  if (!die.marks.includes('r')) die.marks += 'r';
}

/** Marks the dice that are still kept as discarded; one that is already out keeps its marks. */
function discard(dice: readonly Die[]): void {
  for (const die of dice) {
    if (!die.kept) continue;
    die.kept = false;
    die.marks += 'd';
  }
}

/** The values that appear `count` times or more among `values`, and pass the condition of `m`/`mt`. */
function repeated(values: readonly number[], count: number, cond: Cond | null): Set<number> {
  const seen = new Map<number, number>();
  for (const value of values) seen.set(value, (seen.get(value) ?? 0) + 1);
  const found = new Set<number>();
  seen.forEach((times, value) => {
    // Without a condition, the negative values of a Fate die do not count.
    if (times >= count && (cond ? matches(cond, value) : value >= 0)) found.add(value);
  });
  return found;
}

function rollDice(node: DiceNode, scope: Scope): Evaluated {
  const { run } = scope;
  const { modifiers } = node;
  const average = run.average;
  const counting = modifiers.some((m) => m.type === 'success' || m.type === 'failure');
  const distinct = modifiers.some((m) => m.type === 'match' && m.distinct);
  if (average && (counting || distinct)) throw new DiceError(t('error.noAverage'));

  // Quantity and faces, then the targets that are rolled before the dice.
  const quantity = node.count === null ? 1 : Math.round(numberOf(node.count, scope));
  let min = 1;
  let max: number;
  let fate = false;
  switch (node.faces.kind) {
    case 'number':
      max = node.faces.value;
      break;
    case 'percent':
      max = 100;
      break;
    case 'fate':
      min = -1;
      max = 1;
      fate = true;
      break;
    default:
      max = Math.round(numberOf(node.faces.expr, scope));
  }
  // A die is compared by its face (1 to 3 on a Fate die) in explosions and rerolls, and by its value in everything else.
  const face = (natural: number): number => (fate ? natural + 2 : natural);
  const plan: Plan = { explode: null, rerolls: [], cs: [], cf: [] };
  if (!average) {
    for (const m of modifiers) {
      if (m.type === 'explode') {
        plan.explode = { mode: m.mode, cond: m.target ? condOf(m.target, scope) : { op: '=', value: fate ? 3 : max } };
      } else if (m.type === 'reroll') {
        plan.rerolls.push({ once: m.once, cond: m.target ? condOf(m.target, scope) : { op: '=', value: fate ? 1 : min } });
      } else if (m.type === 'critical') {
        (m.kind === 'success' ? plan.cs : plan.cf).push(condOf(m.target, scope));
      }
    }
  }

  // The dice.
  const dice: Die[] = [];
  if (quantity > 0) {
    if (max < 1) throw new DiceError(t('error.noFaces'));
    if (run.shared.rolled + quantity > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
    const newDie = (extra: boolean): Die => ({ min, max, value: 0, natural: 0, kept: true, extra, marks: '', good: false, bad: false });
    const draw = (): number => {
      if (++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
      return min + Math.floor(run.random() * (max - min + 1));
    };
    /** `ro` rerolls once per die written, counting its whole chain of explosions. */
    const rerolls = (cmp: number, state: { onceUsed: boolean }): boolean => {
      if (plan.rerolls.some((r) => !r.once && matches(r.cond, cmp))) return true;
      if (state.onceUsed || !plan.rerolls.some((r) => r.once && matches(r.cond, cmp))) return false;
      state.onceUsed = true;
      return true;
    };
    const explode = plan.explode;
    for (let i = 0; i < quantity; i++) {
      const state = { onceUsed: false };
      if (average) {
        const die = newDie(false);
        run.shared.rolled++;
        die.value = die.natural = (min + max) / 2;
        dice.push(die);
      } else if (explode?.mode === '!!') {
        // One die that adds every explosion; the last face decides the explosion and the reroll.
        const die = newDie(false);
        for (;;) {
          let sum = 0;
          let first: number | null = null;
          let last: number;
          let exploded = false;
          for (;;) {
            last = draw();
            if (first === null) first = last;
            sum += last;
            if (!matches(explode.cond, face(last))) break;
            exploded = true;
          }
          if (rerolls(face(last), state)) {
            markRerolled(die);
            continue;
          }
          die.value = sum;
          die.natural = first;
          if (exploded) die.marks += '!';
          break;
        }
        dice.push(die);
      } else {
        // `!p` takes 1 off every draw of the chain after the first, rerolls included.
        let die = newDie(false);
        for (let drawIndex = 0; ; drawIndex++) {
          const natural = draw();
          if (explode && matches(explode.cond, face(natural))) {
            die.natural = natural;
            die.value = explode.mode === '!p' && drawIndex > 0 ? natural - 1 : natural;
            die.marks += '!';
            dice.push(die);
            die = newDie(true);
          } else if (rerolls(face(natural), state)) {
            markRerolled(die);
          } else {
            die.natural = natural;
            die.value = explode?.mode === '!p' && drawIndex > 0 ? natural - 1 : natural;
            dice.push(die);
            break;
          }
        }
      }
    }
  }

  // Critical dice, by the final value.
  if (!average) {
    const tests = (conds: Cond[]): ValueTest[] => conds.map((cond) => (value) => matches(cond, value));
    const cs = tests(plan.cs);
    const cf = tests(plan.cf);
    for (const die of dice) Object.assign(die, criticalOf(die, fate, cs, cf));
  }

  // Keep first, then discard among the kept; each modifier acts on what is left.
  let alive = dice;
  for (const m of modifiers) {
    if (m.type !== 'keep') continue;
    const keep = new Set(ranked(alive, m.which === 'high' ? 'desc' : 'asc').slice(0, m.count ?? 1));
    discard(alive.filter((die) => !keep.has(die)));
    alive = alive.filter((die) => keep.has(die));
  }
  for (const m of modifiers) {
    if (m.type !== 'drop') continue;
    const out = new Set(ranked(alive, m.which === 'low' ? 'asc' : 'desc').slice(0, m.count ?? 1));
    discard(alive.filter((die) => out.has(die)));
    alive = alive.filter((die) => !out.has(die));
  }

  // Successes, failures and matches, on the kept dice; their targets are rolled now.
  let success: Cond | null = null;
  const failures: Cond[] = [];
  let match: { distinct: boolean; count: number; cond: Cond | null } | null = null;
  for (const m of modifiers) {
    if (m.type === 'success') success = condOf(m.target, scope);
    else if (m.type === 'failure') failures.push(condOf(m.target, scope));
    else if (m.type === 'match' && !average) {
      match = { distinct: m.distinct, count: m.count ?? 2, cond: m.target ? condOf(m.target, scope) : null };
    }
  }
  if (success) {
    for (const die of alive) {
      if (matches(success, die.value)) die.marks += '*';
      if (failures.some((cond) => matches(cond, die.value))) die.marks += '-';
    }
  }
  if (match) {
    const same = repeated(
      alive.map((die) => die.value),
      match.count,
      match.cond,
    );
    for (const die of alive) if (same.has(die.value)) die.marks += 'm';
  }

  // The total can be redone from the units that are still kept.
  const counted = match;
  const hit = success;
  const units: Unit[] = dice.map((die) => ({ value: die.value, kept: die.kept, dice: [die] }));
  const total = (): number => {
    const values = units.filter((unit) => unit.kept).map((unit) => unit.value);
    if (counted?.distinct) return repeated(values, counted.count, counted.cond).size;
    if (hit) {
      const hits = values.filter((value) => matches(hit, value)).length;
      return hits - values.filter((value) => failures.some((cond) => matches(cond, value))).length;
    }
    return values.reduce((sum, value) => sum + value, 0);
  };

  // Sorting only changes how the dice are shown; it includes the discarded ones.
  const sort = modifiers.find((m): m is Extract<Modifier, { type: 'sort' }> => m.type === 'sort');
  const shown = sort ? ranked(dice, sort.order === 'asc' ? 'asc' : 'desc') : dice;
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => `[${shown.map((die) => `${formatNumber(die.value)}${die.marks}`).join(', ')}]`,
  });

  return {
    items: [{ value: numberValue(total()), dice }],
    pool: {
      terms: [units],
      total: (one) => (one ? one.value : total()),
      parts: counting || distinct ? 'value' : 'dice',
    },
  };
}

// Groups

/** The dice of several results, each once and in order. */
function uniqueDice(lists: readonly (readonly RolledDie[])[]): Die[] {
  const seen = new Set<RolledDie>();
  const out: Die[] = [];
  for (const list of lists) {
    for (const die of list) {
      if (seen.has(die)) continue;
      seen.add(die);
      out.push(die as Die);
    }
  }
  return out;
}

/** The only kept die of a unit, the one that takes the mark of a count; null when there are none or several. */
function soleDie(unit: Unit): Die | null {
  const kept = unit.dice.filter((die) => die.kept);
  return kept.length === 1 ? kept[0] : null;
}

function rollGroup(node: Extract<Node, { type: 'group' }>, scope: Scope): Evaluated {
  const { run } = scope;
  const mods = node.modifiers;
  const keeps = mods.filter((m): m is Extract<Modifier, { type: 'keep' }> => m.type === 'keep');
  const drops = mods.filter((m): m is Extract<Modifier, { type: 'drop' }> => m.type === 'drop');
  const successMod = mods.find((m): m is Extract<Modifier, { type: 'success' }> => m.type === 'success');
  const failureMods = mods.filter((m): m is Extract<Modifier, { type: 'failure' }> => m.type === 'failure');
  const counting = successMod !== undefined;
  if (run.average && counting) throw new DiceError(t('error.noAverage'));

  // The modifiers leave the breakdown, like those of a die.
  if (mods.length > 0) scope.snippets.push({ start: mods[0].start, end: node.end, text: () => '' });

  const args = node.args.map((arg) => ({ arg, ev: evaluate(arg.expr, scope, true) }));
  const only = args.length === 1 ? args[0].ev : null;
  const pool = only && only.items.length === 1 ? only.pool : null;

  // The targets of the count are rolled after the dice.
  const success = successMod ? condOf(successMod.target, scope) : null;
  const failures = failureMods.map((m) => condOf(m.target, scope));
  const hitsOf = (values: readonly number[]): number =>
    values.filter((v) => success && matches(success, v)).length - values.filter((v) => failures.some((cond) => matches(cond, v))).length;

  /** Keeps and discards among the units still kept, by value; a tie goes to the first. Then the dice that no kept unit uses are discarded. */
  const keepAndDrop = (units: Unit[]): void => {
    const before = units.filter((unit) => unit.kept);
    let alive = before;
    for (const m of keeps) {
      const keep = new Set(ranked(alive, m.which === 'high' ? 'desc' : 'asc').slice(0, m.count ?? 1));
      alive = alive.filter((unit) => keep.has(unit));
    }
    for (const m of drops) {
      const out = new Set(ranked(alive, m.which === 'low' ? 'asc' : 'desc').slice(0, m.count ?? 1));
      alive = alive.filter((unit) => !out.has(unit));
    }
    const used = new Set<RolledDie>(uniqueDice(alive.map((unit) => unit.dice)));
    for (const unit of before) {
      if (alive.includes(unit)) continue;
      unit.kept = false;
      discard(unit.dice.filter((die) => !used.has(die)));
    }
  };

  /** Counts the units still kept, each by `valueOf`. The marks of a count inside the group give way to these. */
  const count = (units: Unit[], valueOf: (unit: Unit) => number): number => {
    for (const die of uniqueDice(units.map((unit) => unit.dice))) die.marks = die.marks.replace(/[*-]/g, '');
    const kept = units.filter((unit) => unit.kept);
    for (const unit of kept) {
      const value = valueOf(unit);
      const die = soleDie(unit);
      if (success && matches(success, value) && die) die.marks += '*';
      if (failures.some((cond) => matches(cond, value)) && die) die.marks += '-';
    }
    return hitsOf(kept.map(valueOf));
  };

  let total: number;
  let dice: Die[];
  let elements: RolledItem[] | undefined;
  let highlight: Highlight | undefined;
  let parts: Pool['parts'] = 'value';

  if (only && pool) {
    // One expression with its own pool: the pieces of the pool are what the modifiers act on.
    const item = only.items[0];
    dice = uniqueDice([item.dice]);
    highlight = item.highlight;
    const units = pool.terms.reduce<Unit[]>((all, term) => all.concat(term), []);
    if (pool.terms.length === 0) {
      // No dice of its own: only a count looks at it, and keeping or discarding does nothing.
      total = counting ? hitsOf([pool.total()]) : pool.total();
    } else {
      if (counting && pool.terms.length > 1) throw new DiceError(t('error.groupShape'));
      keepAndDrop(units);
      total = counting ? count(units, (unit) => pool.total(unit)) : pool.total();
    }
    if (!counting) parts = pool.parts;
  } else {
    // Several expressions, or one that gave a list: each result is an element worth its own value.
    const sources: { item: RolledItem; label: string | undefined }[] = [];
    for (const { arg, ev } of args) for (const item of ev.items) sources.push({ item, label: arg.label ?? item.label });
    const units: Unit[] = sources.map(({ item }) => ({ value: numeric(item), kept: true, dice: item.dice as Die[] }));
    keepAndDrop(units);
    total = counting ? count(units, (unit) => unit.value) : units.filter((unit) => unit.kept).reduce((sum, unit) => sum + unit.value, 0);
    dice = uniqueDice(sources.map(({ item }) => item.dice));
    const keptItems = sources.filter((_, i) => units[i].kept);
    if (!counting) {
      elements = keptItems.map(({ item, label }) => {
        const element: RolledItem = { value: item.value, dice: item.dice };
        if (label !== undefined) element.label = label;
        if (item.highlight !== undefined) element.highlight = item.highlight;
        return element;
      });
    }
    // A function may have set the highlight of a result; then only the marks of functions count, and not the dice.
    // An element without a mark of a function counts as having none, like the operands of a calculation.
    if (keptItems.some(({ item }) => item.highlight !== undefined)) {
      highlight = keptItems.reduce<Highlight>(
        (all, { item }) => joinHighlights(all, item.highlight !== undefined ? item.highlight : null),
        null,
      );
    }
  }

  if (!Number.isFinite(total)) throw new DiceError(t('error.notFinite'));
  // To the outside, the group is a single piece worth its total, and 0 if an outer group discards it.
  const whole: Unit = { value: total, kept: true, dice };
  const item: RolledItem = { value: numberValue(total), dice };
  if (highlight !== undefined) item.highlight = highlight;
  const result: Evaluated = {
    items: [item],
    pool: { terms: [[whole]], total: (one) => (one ? one.value : whole.kept ? whole.value : 0), parts },
  };
  if (elements) result.elements = elements;
  return result;
}

// Functions

export const functionsOf = (request: EvalRequest): ReadonlyMap<string, RollFunction> => request.functions ?? BUILT_IN;

/**
 * The argument opened in parts, for `each` and `wild`. The rules are in "Desenho do avaliador" of the plan.
 * `items` are the results of `ev` with the label of the argument.
 */
function partsOf(ev: Evaluated, items: RolledItem[]): RolledItem[] | null {
  if (items.length >= 2) return items;
  if (ev.elements) return ev.elements;
  const pool = ev.pool;
  if (!pool) return null;
  if (pool.parts === 'value') return items;
  if (pool.parts !== 'dice') return null;
  // One part per written die, with the extras of its explosions; it is worth the sum of the kept ones.
  const chains: Die[][] = [];
  for (const die of ev.items[0].dice as readonly Die[]) {
    if (die.extra && chains.length > 0) chains[chains.length - 1].push(die);
    else chains.push([die]);
  }
  return chains
    .filter((chain) => chain.some((die) => die.kept))
    .map((chain) => ({
      value: numberValue(chain.reduce((sum, die) => (die.kept ? sum + die.value : sum), 0)),
      dice: chain,
    }));
}

/** What a function may return: one number, or one to MAX_RESULTS results made of the dice it received. */
function checked(result: unknown, received: ReadonlySet<RolledDie>): { items: RolledItem[]; notes: string[] } | null {
  if (typeof result === 'number') {
    return Number.isFinite(result) ? { items: [{ value: numberValue(result), dice: [...received] }], notes: [] } : null;
  }
  if (typeof result !== 'object' || result === null) return null;
  const { items, notes = [] } = result as { items?: unknown; notes?: unknown };
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_RESULTS) return null;
  if (!Array.isArray(notes) || notes.some((note) => typeof note !== 'string')) return null;
  const clean: RolledItem[] = [];
  for (const raw of items as unknown[]) {
    if (typeof raw !== 'object' || raw === null) return null;
    const { value, dice, label, highlight } = raw as Partial<RolledItem> & { value?: Partial<ItemValue> & { items?: unknown } };
    if (typeof value !== 'object' || value === null) return null;
    let okValue: ItemValue;
    if (value.kind === 'number' && typeof value.value === 'number' && Number.isFinite(value.value)) {
      okValue = numberValue(value.value);
    } else if (value.kind === 'text' && typeof value.text === 'string') {
      okValue = { kind: 'text', text: value.text };
    } else if (value.kind === 'tally' && Array.isArray(value.items)) {
      const tally: { label: string; count: number }[] = [];
      for (const entry of value.items as { label?: unknown; count?: unknown }[]) {
        if (typeof entry !== 'object' || entry === null || typeof entry.label !== 'string' || typeof entry.count !== 'number' || !Number.isFinite(entry.count)) return null;
        tally.push({ label: entry.label, count: entry.count });
      }
      okValue = { kind: 'tally', items: tally };
    } else {
      return null;
    }
    if (!Array.isArray(dice) || (dice as unknown[]).some((die) => !received.has(die as RolledDie))) return null;
    if (label !== undefined && typeof label !== 'string') return null;
    if (highlight !== undefined && highlight !== null && highlight !== 'max' && highlight !== 'min' && highlight !== 'mixed') return null;
    const item: RolledItem = { value: okValue, dice: [...(dice as RolledDie[])] };
    if (label !== undefined) item.label = label;
    if (highlight !== undefined) item.highlight = highlight;
    clean.push(item);
  }
  return { items: clean, notes: notes as string[] };
}

function call(node: Extract<Node, { type: 'call' }>, scope: Scope): Evaluated {
  const { run } = scope;
  const { name } = node;
  const fn = functionsOf(run.request).get(name);
  if (!fn) throw new DiceError(t('error.unknownFunction', { name, pos: node.start + 1 }));

  if ('map' in fn) {
    // A calculation on a number: it goes on working for every result, and inside a group.
    const map = (value: number): number => {
      const mapped = fn.map(value);
      if (!Number.isFinite(mapped)) throw new DiceError(t('error.notFinite'));
      return mapped;
    };
    const arg = node.args[0];
    const inner = evaluate(arg.expr, scope);
    const pool = inner.pool;
    return {
      items: inner.items.map((item) => {
        const mapped: RolledItem = { ...item, value: numberValue(map(numeric(item))) };
        const label = arg.label ?? item.label;
        if (label !== undefined) mapped.label = label;
        return mapped;
      }),
      pool: pool && { terms: pool.terms, total: (one) => map(pool.total(one)), parts: pool.parts === 'value' ? 'value' : null },
    };
  }

  // The arguments are not rolled yet: the function decides when, and how many times.
  const received = new Set<RolledDie>();
  const rollings: Snippet[][][] = node.args.map(() => []);
  const thrown: number[] = [];
  /** One more roll of the argument at `index`; each one counts as a die and has a list of snippets of its own. */
  const rollArg = (index: number): Evaluated => {
    if (++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
    const snippets: Snippet[] = [];
    rollings[index].push(snippets);
    return evaluate(node.args[index].expr, { run, text: scope.text, snippets }, true);
  };
  const args: FunctionArg[] = node.args.map((arg, index) => {
    const given: FunctionArg = {
      text: scope.text.slice(arg.start, arg.end),
      roll: () => {
        const ev = rollArg(index);
        const items = ev.items.map((item) => {
          const label = arg.label ?? item.label;
          return label === undefined ? item : { ...item, label };
        });
        for (const die of uniqueDice(items.map((item) => item.dice))) received.add(die);
        return { items, parts: partsOf(ev, items) };
      },
      integer: (min, max) => {
        const ev = rollArg(index);
        if (ev.items.length !== 1) throw new DiceError(t('error.listHere'));
        const value = run.average ? Math.round(numeric(ev.items[0])) : numeric(ev.items[0]);
        if (!Number.isInteger(value) || value < min || value > max) {
          throw new DiceError(t('error.argInteger', { index: index + 1, name, min, max }));
        }
        return value;
      },
    };
    if (arg.label !== undefined) given.label = arg.label;
    return given;
  });
  const ctx: FunctionContext = {
    average: run.average,
    rollDie: (faces) => {
      if (!Number.isInteger(faces) || faces < 1) throw new DiceError(t('error.noFaces'));
      if (++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
      const face = 1 + Math.floor(run.random() * faces);
      thrown.push(face);
      return face;
    },
    fail: (message) => {
      throw new DiceError(message);
    },
  };

  let result: unknown;
  try {
    result = fn.evaluate(args, ctx);
  } catch (e) {
    // Our own errors, and the ones of ctx.fail, are already readable; anything else is a defect of the function.
    if (e instanceof DiceError) throw e;
    throw new DiceError(t('error.functionFailed', { name, message: e instanceof Error ? e.message : String(e) }));
  }
  const invalid = new DiceError(t('error.functionResult', { name }));
  // An async function gives a Promise: it is refused, and its failure must not go unhandled.
  if (typeof (result as { then?: unknown } | null)?.then === 'function') {
    (result as Promise<unknown>).then(undefined, () => undefined);
    throw invalid;
  }
  const returned = checked(result, received);
  if (!returned) throw invalid;

  // A die the function rolled and did not give back is a die it did not use.
  const used = new Set<RolledDie>();
  for (const item of returned.items) for (const die of item.dice) used.add(die);
  discard([...received].filter((die) => !used.has(die)) as Die[]);
  for (const note of returned.notes) if (!run.notes.includes(note)) run.notes.push(note);

  // The breakdown: every roll of an argument, apart by "; ", and the dice the function rolled by itself after the ")".
  node.args.forEach((arg, index) => {
    scope.snippets.push({
      start: arg.start,
      end: arg.end,
      text: () =>
        rollings[index].length === 0
          ? scope.text.slice(arg.start, arg.end)
          : rollings[index].map((snippets) => render(scope.text, snippets, arg.start, arg.end)).join('; '),
    });
  });
  if (thrown.length > 0) scope.snippets.push({ start: node.end, end: node.end, text: () => `[${thrown.join(', ')}]` });

  const [first] = returned.items;
  const single = returned.items.length === 1 && first.value.kind === 'number' ? first.value.value : null;
  return {
    items: returned.items,
    pool: single === null ? null : { terms: [], total: () => single, parts: 'value' },
  };
}

// Names

/** A note field (a number) or a saved formula, of this engine or of the legacy one. */
function rollName(node: Extract<Node, { type: 'name' }>, scope: Scope, alone: boolean): Evaluated {
  const { run } = scope;
  const found = run.request.resolve?.(node.name);
  if (found === undefined) throw new DiceError(t('error.unknownName', { name: node.name }));
  if (typeof found === 'number') {
    if (!Number.isFinite(found)) throw new DiceError(t('error.notFinite'));
    scope.snippets.push({ start: node.start, end: node.end, text: () => formatNumber(found) });
    return plainNumber(found);
  }
  if ('error' in found) throw new DiceError(t('error.savedFormula', { name: node.name, message: found.error }));

  if (run.nameDepth >= MAX_NAME_DEPTH) throw new DiceError(t('error.selfRef', { name: node.name }));
  // Each saved formula used counts as one die.
  if (++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
  if (found.engine === 'legacy') return rollLegacyName(node, scope, found.formula, alone);

  const resolved = found.formula;
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(resolved, functionsOf(run.request));
  } catch (e) {
    if (e instanceof DiceError) throw new DiceError(t('error.savedFormula', { name: node.name, message: e.message }));
    throw e;
  }
  // Only the formula is shown: the free text after it is dropped.
  const text = resolved.slice(0, parsed.end);
  const inner: Scope = { run, text, snippets: [] };
  run.nameDepth++;
  let evaluated: Evaluated;
  try {
    evaluated = evaluate(parsed.node, inner, true);
  } finally {
    run.nameDepth--;
  }
  const compound = evaluated.compound === true;
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => (compound && !alone ? `(${render(text, inner.snippets)})` : render(text, inner.snippets)),
  });
  return { ...evaluated, compound };
}

/** A saved formula of the legacy engine: the facade rolls it, and it comes back as a number without dice of its own. */
function rollLegacyName(node: Extract<Node, { type: 'name' }>, scope: Scope, formula: string, alone: boolean): Evaluated {
  const { run } = scope;
  if (!run.bridge) throw new DiceError(t('error.unknownName', { name: node.name }));
  const legacy = run.bridge.roll(node.name, formula, run.nameDepth + 1);
  for (const note of legacy.notes) if (!run.notes.includes(note)) run.notes.push(note);
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => (legacy.compound && !alone ? `(${legacy.text})` : legacy.text),
  });
  const plain = plainNumber(legacy.value);
  // Like a function's: only the marks of the legacy roll count, and the dice of the rest of the formula keep theirs otherwise.
  if (legacy.highlight !== null) plain.items[0].highlight = legacy.highlight;
  return { ...plain, compound: legacy.compound };
}

// The result

/** The part of the text from `from` to `to`, with each rolled part replaced by what it gave. */
function render(text: string, snippets: readonly Snippet[], from = 0, to = text.length): string {
  let out = '';
  let pos = from;
  for (const snippet of [...snippets].sort((a, b) => a.start - b.start)) {
    if (snippet.start < pos || snippet.end > to) continue;
    out += text.slice(pos, snippet.start) + snippet.text();
    pos = snippet.end;
  }
  return out + text.slice(pos, to);
}

/** A finite number, and never -0. */
function cleanValue(value: ItemValue): ItemValue {
  if (value.kind !== 'number') return value;
  if (!Number.isFinite(value.value)) throw new DiceError(t('error.notFinite'));
  return numberValue(value.value === 0 ? 0 : value.value);
}

/**
 * Rolls `formula` with the new engine. Throws a `DiceError` with the message
 * already translated; `request.random` is the only source of chance. `link`
 * ties the roll to the one around it when the facade rolls a name across engines.
 */
export function rollFormula(formula: string, request: EvalRequest = {}, link: Link = { shared: { rolled: 0 }, depth: 0 }): Outcome {
  const { node } = parse(formula, functionsOf(request));
  const run: Run = {
    random: request.random ?? Math.random,
    average: request.average ?? false,
    request,
    shared: link.shared,
    bridge: link.bridge,
    notes: [],
    nameDepth: link.depth,
  };
  const scope: Scope = { run, text: formula, snippets: [] };
  const evaluated = evaluate(node, scope, true);
  if (evaluated.items.length > MAX_RESULTS) throw new DiceError(t('error.tooManyResults', { max: MAX_RESULTS }));

  const items: ResultItem[] = evaluated.items.map((item) => {
    const result: ResultItem = {
      value: cleanValue(item.value),
      highlight: item.highlight !== undefined ? item.highlight : highlightOf(item.dice),
    };
    if (item.label !== undefined) result.label = item.label;
    return result;
  });
  const highlight: Highlight = items.length === 1 ? items[0].highlight : commonHighlight(items.map((item) => item.highlight));
  return {
    value: items.length === 1 ? items[0].value : { kind: 'list', items },
    breakdown: render(formula, scope.snippets).trim(),
    highlight,
    notes: run.notes,
    average: run.average,
  };
}
