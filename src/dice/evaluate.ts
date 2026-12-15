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
import type { RollFunction, RolledDie, RolledItem } from './functions/types.ts';
import { commonHighlight, criticalOf, highlightOf, joinHighlights } from './highlight.ts';
import type { ValueTest } from './highlight.ts';
import { parse } from './parser.ts';
import type { Highlight, ItemValue, Outcome, ResultItem, RollRequest } from './types.ts';

/** Dice drawn in one roll, with explosions, rerolls and saved formulas. */
export const MAX_DICE = 10_000;
/** Results in one list. */
export const MAX_RESULTS = 100;

/** The request the evaluator reads; the functions move into `RollRequest` when the engines are linked. */
export interface EvalRequest extends RollRequest {
  functions?: ReadonlyMap<string, RollFunction>;
}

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
  /** Draws so far. */
  drawn: number;
  notes: string[];
  /** Saved formulas inside saved formulas. */
  nameDepth: number;
}

/** Where a node writes its snippets: each argument that is rolled again has a list of its own. */
interface Scope {
  readonly run: Run;
  readonly snippets: Snippet[];
}

type DiceNode = Extract<Node, { type: 'dice' }>;

const NO_FUNCTIONS: ReadonlyMap<string, RollFunction> = new Map();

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
  const { items } = evaluate(node, { run: scope.run, snippets: [] });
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

function evaluate(node: Node, scope: Scope): Evaluated {
  switch (node.type) {
    case 'number':
      return plainNumber(node.value);
    case 'paren':
      return evaluate(node.expr, scope);
    case 'negate':
      return negate(node, scope);
    case 'binary':
      return binary(node, scope);
    case 'dice':
      return rollDice(node, scope);
    default:
      // Groups, names and functions come in tasks 3.3 and 3.4; the plugin does not use this engine before then.
      throw new Error(`The new engine does not read a ${node.type} yet.`);
  }
}

function negate(node: Extract<Node, { type: 'negate' }>, scope: Scope): Evaluated {
  const inner = evaluate(node.expr, scope);
  if (node.sign === '+') return inner;
  const pool = inner.pool;
  return {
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
  if (!l || !r) return { items, pool: null };
  let parts: Pool['parts'] = null;
  if (l.parts === 'value' && r.parts === 'value') parts = 'value';
  else if (op === '+' && l.parts === 'dice' && r.parts === 'dice') parts = 'dice';
  return { items, pool: { terms: [...l.terms, ...r.terms], total: (one) => arith(op, l.total(one), r.total(one)), parts } };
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
function ranked(dice: readonly Die[], order: 'asc' | 'desc'): Die[] {
  const index = new Map(dice.map((die, i) => [die, i] as const));
  const sign = order === 'asc' ? 1 : -1;
  return [...dice].sort((x, y) => sign * (x.value - y.value) || (index.get(x) ?? 0) - (index.get(y) ?? 0));
}

/** A die that was rerolled once or many times shows a single 'r'. */
function markRerolled(die: Die): void {
  if (!die.marks.includes('r')) die.marks += 'r';
}

function discard(dice: readonly Die[]): void {
  for (const die of dice) {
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
    if (run.drawn + quantity > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
    const newDie = (extra: boolean): Die => ({ min, max, value: 0, natural: 0, kept: true, extra, marks: '', good: false, bad: false });
    const draw = (): number => {
      if (++run.drawn > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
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
        run.drawn++;
        die.value = die.natural = (min + max) / 2;
        dice.push(die);
      } else if (explode?.mode === '!!') {
        // One die that adds every explosion; the last face decides the explosion and the reroll.
        const die = newDie(false);
        for (;;) {
          let sum = 0;
          let last: number;
          let exploded = false;
          for (;;) {
            last = draw();
            sum += last;
            if (!matches(explode.cond, face(last))) break;
            exploded = true;
          }
          if (rerolls(face(last), state)) {
            markRerolled(die);
            continue;
          }
          die.value = sum;
          die.natural = last;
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

// The result

/** The formula with each rolled part replaced by what it gave. */
function render(text: string, snippets: readonly Snippet[]): string {
  let out = '';
  let pos = 0;
  for (const snippet of [...snippets].sort((a, b) => a.start - b.start)) {
    if (snippet.start < pos) continue;
    out += text.slice(pos, snippet.start) + snippet.text();
    pos = snippet.end;
  }
  return out + text.slice(pos);
}

/** A finite number, and never -0. */
function cleanValue(value: ItemValue): ItemValue {
  if (value.kind !== 'number') return value;
  if (!Number.isFinite(value.value)) throw new DiceError(t('error.notFinite'));
  return numberValue(value.value === 0 ? 0 : value.value);
}

/**
 * Rolls `formula` with the new engine. Throws a `DiceError` with the message
 * already translated; `request.random` is the only source of chance.
 */
export function rollFormula(formula: string, request: EvalRequest = {}): Outcome {
  const { node } = parse(formula, request.functions ?? NO_FUNCTIONS);
  const run: Run = {
    random: request.random ?? Math.random,
    average: request.average ?? false,
    request,
    drawn: 0,
    notes: [],
    nameDepth: 0,
  };
  const scope: Scope = { run, snippets: [] };
  const evaluated = evaluate(node, scope);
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
