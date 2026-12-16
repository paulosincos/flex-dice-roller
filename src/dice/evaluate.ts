/**
 * Rolls a formula: the tree from a parser becomes an `Outcome`. The random
 * source is injected, every draw counts toward a global limit, and the
 * breakdown is only put together at the end, because a group or a function may
 * still discard a die after it was rolled. The tree already says everything
 * that differs between notations, so nothing here asks where it came from.
 */
import { formatNumber } from '../format.ts';
import { t } from '../i18n.ts';
import type { BinaryOp, DiceNode, Formula, Node, Rules, Step, Target } from './ast.ts';
import { DiceError } from './errors.ts';
import { BUILT_IN } from './functions/registry.ts';
import type { FunctionArg, FunctionContext, RollFunction, RolledDie, RolledItem } from './functions/types.ts';
import { commonHighlight, criticalOf, highlightAll, highlightOf, joinHighlights } from './highlight.ts';
import type { Term, ValueTest } from './highlight.ts';
import type { Engine, Highlight, ItemValue, Outcome, ResultItem, RollRequest } from './types.ts';

/** Dice drawn in one roll, with explosions, rerolls and saved formulas. */
export const MAX_DICE = 10_000;
/** Results in one list. */
export const MAX_RESULTS = 100;
/** Saved formulas inside saved formulas. */
export const MAX_NAME_DEPTH = 10;

/** What the evaluator reads of the request. */
export type EvalRequest = Omit<RollRequest, 'engine'>;

/** Reads a saved formula into a tree; the caller knows how. Throws `DiceError`. */
export type ReadFormula = (formula: string, engine: Engine) => Formula;

// The types of the design: they do not leave the evaluator.

interface Die extends RolledDie {
  value: number; // the contract only reads it; the evaluator changes it
  natural: number;
  kept: boolean;
  from: Die | null; // the die whose explosion made this one; null for a die of the formula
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
  readonly read: ReadFormula;
  /** The dice drawn so far, saved formulas included. */
  rolled: number;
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
  /** The rules of the formula this text belongs to. */
  readonly rules: Rules;
  /** The written dice of this formula, for the highlight that looks at all of them. */
  readonly terms: Term[];
}

// Numbers and arithmetic

const numberValue = (value: number): ItemValue => ({ kind: 'number', value });

/** The number of a result; anything else cannot be used in a calculation. */
function numeric(item: RolledItem): number {
  if (item.value.kind !== 'number') throw new DiceError(t('error.notNumber'));
  return item.value.value;
}

function arith(op: BinaryOp, a: number, b: number, finite: boolean): number {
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
  if (finite && !Number.isFinite(result)) throw new DiceError(t('error.notFinite'));
  return result;
}

/**
 * A value for a place that takes a single number: a quantity, faces or a target.
 * Its dice stay out of the result, and out of the highlight unless `record` says so.
 */
function numberOf(node: Node, scope: Scope, record = false): number {
  const { items } = evaluate(node, { run: scope.run, text: scope.text, snippets: [], rules: scope.rules, terms: record ? scope.terms : [] });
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

/** A condition with its target already rolled. */
interface Cond {
  op: Target['op'];
  value: number;
}

function matches(cond: Cond, value: number): boolean {
  switch (cond.op) {
    case '=':
      return value === cond.value;
    case '!=':
      return value !== cond.value;
    case '>':
      return value > cond.value;
    case '>=':
      return value >= cond.value;
    case '<':
      return value < cond.value;
    case '<=':
      return value <= cond.value;
    default:
      return false;
  }
}

const some = (conds: readonly Cond[], value: number): boolean => conds.some((cond) => matches(cond, value));

/** The score of a die in a count: a success is worth 1 and a failure -1; with `exclusive`, a failure wins. */
function scoreOf(hits: readonly Cond[], misses: readonly Cond[], exclusive: boolean): (value: number) => number {
  return (value) => (exclusive ? (some(misses, value) ? -1 : some(hits, value) ? 1 : 0) : (some(hits, value) ? 1 : 0) - (some(misses, value) ? 1 : 0));
}

/** The targets rolled together, in the order they were written. */
function rollTargets(targets: readonly Target[], scope: Scope): Map<Target, Cond> {
  const rolled = new Map<Target, Cond>();
  for (const target of [...targets].sort((a, b) => a.start - b.start)) rolled.set(target, { op: target.op, value: numberOf(target.value, scope) });
  return rolled;
}

function rolledTarget(rolled: ReadonlyMap<Target, Cond>, target: Target): Cond {
  const cond = rolled.get(target);
  if (!cond) throw new Error('A target was not rolled.');
  return cond;
}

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
  const { finite } = scope.rules;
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
    const item: RolledItem = { value: numberValue(arith(op, numeric(x), numeric(y), finite)), dice: [...x.dice, ...y.dice] };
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
  return { items, pool: { terms: [...l.terms, ...r.terms], total: (one) => arith(op, l.total(one), r.total(one), finite), parts }, compound: true };
}

// Dice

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
  const { run, rules } = scope;
  const { steps, faces } = node;
  const average = run.average;
  const counting = steps.some((s) => s.type === 'count');
  const distinct = steps.some((s) => s.type === 'match' && s.distinct);
  if (average && !rules.averageCounts && (counting || distinct)) throw new DiceError(t('error.noAverage'));
  const tooMany = (): DiceError => new DiceError(t('error.tooManyDice', { max: MAX_DICE }));

  // Quantity and faces, then the targets that are rolled before the dice.
  const rounds = node.quantity === 'round';
  const asked = node.count === null ? 1 : numberOf(node.count, scope, true);
  const quantity = rounds ? Math.round(asked) : Math.abs(Math.trunc(asked));
  const negative = !rounds && Math.trunc(asked) < 0;
  let min = 1;
  let max = 100;
  switch (faces.kind) {
    case 'range':
      ({ min, max } = faces);
      break;
    case 'expr':
      max = Math.round(numberOf(faces.expr, scope));
      break;
    case 'list':
      min = Math.min(...faces.values);
      max = Math.max(...faces.values);
      break;
    case 'digits':
      min = Number(faces.digits.map(() => 1).join(''));
      max = Number(faces.digits.join(''));
      break;
    default:
      max = 6;
  }
  // A target of `draw` compares the position of the face (1 to 3 on a Fate die) or its value.
  const index = node.targets === 'index';
  const face = (natural: number): number => (index ? natural - min + 1 : natural);
  const one = (target: Target): Cond => ({ op: target.op, value: numberOf(target.value, scope) });
  const all = (targets: readonly Target[], standard: number): Cond[] => (targets.length > 0 ? targets.map(one) : [{ op: '=', value: standard }]);

  const { explode: exploding, rerolls: rerolling } = node.draw;
  let drawn: Map<Target, Cond> = new Map();
  if (!average) {
    const targets: Target[] = [];
    if (exploding?.target) targets.push(exploding.target);
    for (const reroll of rerolling) if (reroll.target) targets.push(reroll.target);
    targets.push(...node.critical.success, ...node.critical.failure);
    drawn = rollTargets(targets, scope);
  }
  // An average rolls no target and draws nothing, so it has none of these.
  const explode =
    !average && exploding
      ? {
          mode: exploding.mode,
          cond: exploding.target ? rolledTarget(drawn, exploding.target) : { op: '=' as const, value: index ? max - min + 1 : max },
        }
      : null;
  const again = average
    ? []
    : rerolling.map((reroll) => ({
        once: reroll.once,
        cond: reroll.target ? rolledTarget(drawn, reroll.target) : { op: '=' as const, value: index ? 1 : min },
      }));
  const cs = average ? [] : node.critical.success.map((target) => rolledTarget(drawn, target));
  const cf = average ? [] : node.critical.failure.map((target) => rolledTarget(drawn, target));

  // The dice.
  let dice: Die[] = [];
  let shownText: string | null = null;
  const newDie = (from: Die | null, value = 0): Die => ({ min, max, value, natural: value, kept: true, from, marks: '', good: false, bad: false });
  const spend = (): void => {
    if (++run.rolled > MAX_DICE) throw tooMany();
  };
  const draw = (): number => {
    spend();
    const r = run.random();
    return faces.kind === 'list' ? faces.values[Math.floor(r * faces.values.length)] : min + Math.floor(r * (max - min + 1));
  };
  if (rounds && quantity > 0 && faces.kind === 'expr' && max < 1) throw new DiceError(t('error.noFaces'));
  if (rounds ? run.rolled + quantity > MAX_DICE : quantity > MAX_DICE) throw tooMany();
  if (faces.kind === 'digits') {
    const parts: string[] = [];
    for (let k = 0; k < quantity; k++) {
      if (average) {
        const v = faces.digits.map((d) => (d + 1) / 2).reduce((a, b) => a * 10 + b, 0);
        dice.push(newDie(null, v));
        parts.push(formatNumber(v));
        continue;
      }
      const digits = faces.digits.map((d) => {
        spend();
        return 1 + Math.floor(run.random() * d);
      });
      dice.push(newDie(null, Number(digits.join(''))));
      parts.push(digits.join(','));
    }
    shownText = `[${parts.join(' | ')}]`;
  } else if (faces.kind === 'stunt') {
    const v = average ? [3.5, 3.5, 3.5] : [draw(), draw(), draw()];
    dice = v.map((x) => newDie(null, x));
    const doubles = !average && new Set(v).size < 3;
    if (doubles) run.notes.push(t('result.stuntPoints', { points: v[2] }));
    shownText = `[${v[0]}, ${v[1]}], ${v[2]}${doubles ? 'S' : ''}`;
  } else {
    for (let i = 0; i < quantity; i++) {
      if (average) {
        if (rules.countsNames) run.rolled++;
        dice.push(newDie(null, faces.kind === 'list' ? faces.values.reduce((a, b) => a + b, 0) / faces.values.length : (min + max) / 2));
        continue;
      }
      // `ro` rerolls once per die written, counting its whole chain of explosions.
      let onceUsed = false;
      const rerolls = (value: number): boolean => {
        if (again.some((r) => !r.once && matches(r.cond, value))) return true;
        if (onceUsed || !again.some((r) => r.once && matches(r.cond, value))) return false;
        onceUsed = true;
        return true;
      };
      if (explode?.mode === 'merge') {
        // One die that adds every explosion; the last face decides the explosion and the reroll.
        const d = newDie(null);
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
          if (rerolls(face(last))) {
            markRerolled(d);
            continue;
          }
          d.value = sum;
          d.natural = first;
          if (exploded) d.marks += '!';
          break;
        }
        dice.push(d);
        continue;
      }
      // `!p` takes 1 off every draw of the chain after the first, rerolls included.
      const head = newDie(null);
      let d = head;
      for (let k = 0; ; k++) {
        const natural = draw();
        const value = explode?.mode === 'penetrate' && k > 0 ? natural - 1 : natural;
        if (explode && matches(explode.cond, face(natural))) {
          Object.assign(d, { natural, value });
          d.marks += '!';
          dice.push(d);
          d = newDie(head);
        } else if (rerolls(face(natural))) {
          markRerolled(d);
        } else {
          Object.assign(d, { natural, value });
          dice.push(d);
          break;
        }
      }
    }
  }

  // The steps, in the order the notation put them.
  let score: ((value: number) => number) | null = null;
  let match: { distinct: boolean; count: number; cond: Cond | null } | null = null;
  let shown: Die[] | null = null;
  // The targets of a count and of `m`/`mt` are rolled together, in the order they were written.
  let late: Map<Target, Cond> | null = null;
  const lateTarget = (target: Target): Cond => {
    if (!late) {
      const targets: Target[] = [];
      for (const s of steps) {
        if (s.type === 'count') targets.push(...s.hits, ...s.misses);
        else if (s.type === 'match' && s.target) targets.push(s.target);
      }
      late = rollTargets(targets, scope);
    }
    return rolledTarget(late, target);
  };
  for (const s of steps) {
    const alive = dice.filter((d) => d.kept);
    if (s.type === 'keep' || s.type === 'drop') {
      const order = ranked(s.which === 'high' && s.ties === 'last' ? [...alive].reverse() : alive, s.which === 'high' ? 'desc' : 'asc');
      discard(s.type === 'keep' ? order.slice(s.count) : order.slice(0, s.count));
    } else if (s.type === 'sort' && s.shownOnly) {
      shown = ranked(dice, s.order);
    } else if (s.type === 'match') {
      if (average) continue;
      match = { distinct: s.distinct, count: s.count, cond: s.target ? lateTarget(s.target) : null };
      const same = repeated(
        alive.map((d) => d.value),
        match.count,
        match.cond,
      );
      for (const d of alive) if (same.has(d.value)) d.marks += 'm';
    } else if (average) {
      continue; // the rest does not change an average
    } else if (s.type === 'sort') {
      dice = ranked(dice, s.order);
    } else if (s.type === 'explode') {
      const conds = all(s.targets, max);
      const out: Die[] = [];
      for (const d of dice) {
        out.push(d);
        let last = d.value;
        let current = d;
        for (let k = 0; k < s.times && some(conds, last); k++) {
          last = draw();
          if (!current.marks.includes('!')) current.marks += '!';
          if (s.merge) d.value += last;
          else out.push((current = newDie(d.from ?? d, last)));
        }
      }
      dice = out;
    } else if (s.type === 'reroll') {
      const conds = all(s.targets, min);
      for (const d of dice) {
        for (let k = 0; k < s.times && some(conds, d.value); k++) {
          d.value = d.natural = draw();
          markRerolled(d);
        }
      }
    } else if (s.type === 'unique') {
      const kinds = faces.kind === 'list' ? new Set(faces.values).size : max - min + 1;
      for (let attempt = 0; kinds >= dice.length && attempt < 100; attempt++) {
        const seen = new Set<number>();
        let clash = false;
        for (const d of dice) {
          if (seen.has(d.value)) {
            clash = true;
            d.value = d.natural = draw();
            if (!d.marks.includes('u')) d.marks += 'u';
          }
          seen.add(d.value);
        }
        if (!clash) break;
      }
    } else if (s.type === 'count') {
      const hits = s.hits.map(lateTarget);
      const misses = s.misses.map(lateTarget);
      score = scoreOf(hits, misses, s.exclusive);
      for (const d of alive) {
        const bad = some(misses, d.value);
        if (some(hits, d.value) && !(s.exclusive && bad)) d.marks += '*';
        if (bad) d.marks += '-';
      }
    }
  }

  // Critical dice, by the final value.
  if (!average) {
    const tests = (conds: Cond[]): ValueTest[] => conds.map((cond) => (value) => matches(cond, value));
    for (const die of dice) Object.assign(die, criticalOf(die, node.critical.faces, tests(cs), tests(cf)));
  }
  scope.terms.push({ dice, plain: !counting && node.critical.faces });

  // The total can be redone from the units that are still kept.
  const units: Unit[] = dice.map((die) => ({ value: die.value, kept: die.kept, dice: [die] }));
  const total = (): number => {
    const values = units.filter((unit) => unit.kept).map((unit) => unit.value);
    const raw = match?.distinct ? repeated(values, match.count, match.cond).size : values.reduce((sum, value) => sum + (score ? score(value) : value), 0);
    return negative ? -raw : raw;
  };

  // Sorting only for show changes the order of the breakdown, and includes the discarded dice.
  const list = shown ?? dice;
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => (negative ? '-' : '') + (shownText ?? `[${list.map((die) => `${formatNumber(die.value)}${die.marks}`).join(', ')}]`),
  });

  return {
    items: [{ value: numberValue(total()), dice }],
    pool: {
      terms: [units],
      total: (unit) => (unit ? unit.value : total()),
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
  const keeps = node.steps.filter((s): s is Extract<Step, { type: 'keep' | 'drop' }> => s.type === 'keep');
  const drops = node.steps.filter((s): s is Extract<Step, { type: 'keep' | 'drop' }> => s.type === 'drop');
  const counted = node.steps.find((s): s is Extract<Step, { type: 'count' }> => s.type === 'count');
  const counting = counted !== undefined;
  if (run.average && counting && !scope.rules.averageCounts) throw new DiceError(t('error.noAverage'));

  // The modifiers leave the breakdown, like those of a die.
  if (node.modifiersAt !== null) scope.snippets.push({ start: node.modifiersAt, end: node.end, text: () => '' });

  const args = node.args.map((arg) => ({ arg, ev: evaluate(arg.expr, scope, true) }));
  const only = args.length === 1 ? args[0].ev : null;
  const pool = only && only.items.length === 1 ? only.pool : null;

  // The targets of the count are rolled after the dice.
  const rolled = counted ? rollTargets([...counted.hits, ...counted.misses], scope) : new Map<Target, Cond>();
  const hits = counted ? counted.hits.map((target) => rolledTarget(rolled, target)) : [];
  const misses = counted ? counted.misses.map((target) => rolledTarget(rolled, target)) : [];
  const score = scoreOf(hits, misses, counted?.exclusive ?? false);
  const hitsOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + score(value), 0);

  /** Keeps and discards among the units still kept, by value; a tie goes to the first. Then the dice that no kept unit uses are discarded. */
  const keepAndDrop = (units: Unit[]): void => {
    const before = units.filter((unit) => unit.kept);
    let alive = before;
    for (const m of keeps) {
      const keep = new Set(ranked(alive, m.which === 'high' ? 'desc' : 'asc').slice(0, m.count));
      alive = alive.filter((unit) => keep.has(unit));
    }
    for (const m of drops) {
      const out = new Set(ranked(alive, m.which === 'low' ? 'asc' : 'desc').slice(0, m.count));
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
      if (some(hits, value) && die) die.marks += '*';
      if (some(misses, value) && die) die.marks += '-';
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
      highlight = keptItems.reduce<Highlight>((all, { item }) => joinHighlights(all, item.highlight !== undefined ? item.highlight : null), null);
    }
  }

  if (!Number.isFinite(total)) throw new DiceError(t('error.notFinite'));
  // To the outside, the group is a single piece worth its total, and 0 if an outer group discards it.
  const whole: Unit = { value: total, kept: true, dice };
  const item: RolledItem = { value: numberValue(total), dice };
  if (highlight !== undefined) item.highlight = highlight;
  const result: Evaluated = {
    items: [item],
    pool: { terms: [[whole]], total: (unit) => (unit ? unit.value : whole.kept ? whole.value : 0), parts },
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
  const chains = new Map<Die, Die[]>();
  for (const die of ev.items[0].dice as readonly Die[]) {
    const head = die.from ?? die;
    const chain = chains.get(head);
    if (chain) chain.push(die);
    else chains.set(head, [die]);
  }
  return [...chains.values()]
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
    if (++run.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
    const snippets: Snippet[] = [];
    rollings[index].push(snippets);
    return evaluate(node.args[index].expr, { ...scope, snippets }, true);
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
      if (++run.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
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

/** A note field (a number) or a saved formula, read and rolled by its own rules. */
function rollName(node: Extract<Node, { type: 'name' }>, scope: Scope, alone: boolean): Evaluated {
  const { run, rules } = scope;
  const found = run.request.resolve?.(node.name);
  if (found === undefined) throw new DiceError(t('error.unknownName', { name: node.name }));
  if (typeof found === 'number') {
    if (!Number.isFinite(found)) throw new DiceError(t('error.notFinite'));
    scope.snippets.push({ start: node.start, end: node.end, text: () => formatNumber(found) });
    return plainNumber(found);
  }
  if ('error' in found) throw new DiceError(t('error.savedFormula', { name: node.name, message: found.error }));

  if (run.nameDepth >= MAX_NAME_DEPTH) throw new DiceError(t('error.selfRef', { name: node.name }));
  // Where the rules say so, each saved formula used counts as one die.
  if (rules.countsNames && ++run.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));

  let parsed: Formula;
  try {
    parsed = run.read(found.formula, found.engine);
  } catch (e) {
    if (e instanceof DiceError) throw new DiceError(t('error.savedFormula', { name: node.name, message: e.message }));
    throw e;
  }
  // Only the formula is shown: the free text after it is dropped.
  const text = found.formula.slice(0, parsed.end);
  const inner: Scope = { run, text, snippets: [], rules: parsed.rules, terms: [] };
  run.nameDepth++;
  let evaluated: Evaluated;
  try {
    evaluated = evaluate(parsed.node, inner, true);
  } finally {
    run.nameDepth--;
  }
  if (rules.constantNames) {
    if (inner.snippets.length === 0) {
      const value = numeric(evaluated.items[0]);
      scope.snippets.push({ start: node.start, end: node.end, text: () => formatNumber(value) });
      return evaluated;
    }
    // Only a calculation that is not the whole formula needs parentheses.
    const whole = scope.text.trim();
    const first = scope.text.indexOf(whole);
    const root = node.start <= first && node.end >= first + whole.length;
    const several = parsed.node.type !== 'dice';
    scope.snippets.push({
      start: node.start,
      end: node.end,
      text: () => (several && !root ? `(${render(text, inner.snippets).trim()})` : render(text, inner.snippets).trim()),
    });
    return evaluated;
  }
  const compound = evaluated.compound === true;
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => (compound && !alone ? `(${render(text, inner.snippets)})` : render(text, inner.snippets)),
  });
  return { ...evaluated, compound };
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
 * Rolls a formula already read into a tree. Throws a `DiceError` with the
 * message already translated; `request.random` is the only source of chance.
 * `text` is what the positions of the tree refer to, and `read` reads the
 * saved formulas it uses.
 */
export function evaluateFormula(formula: Formula, text: string, request: EvalRequest, read: ReadFormula): Outcome {
  const run: Run = {
    random: request.random ?? Math.random,
    average: request.average ?? false,
    request,
    read,
    rolled: 0,
    notes: [],
    nameDepth: 0,
  };
  const { rules } = formula;
  const scope: Scope = { run, text, snippets: [], rules, terms: [] };
  const evaluated = evaluate(formula.node, scope, true);
  if (evaluated.items.length > MAX_RESULTS) throw new DiceError(t('error.tooManyResults', { max: MAX_RESULTS }));

  const items: ResultItem[] = evaluated.items.map((item) => {
    const result: ResultItem = {
      // An infinite total is shown as it is where the rules allow it; `+ 0` turns -0 into 0.
      value: rules.finite ? cleanValue(item.value) : numberValue(numeric(item) + 0),
      highlight: item.highlight !== undefined ? item.highlight : highlightOf(item.dice),
    };
    if (item.label !== undefined) result.label = item.label;
    return result;
  });
  if (rules.highlight === 'all') {
    const all = highlightAll(scope.terms, run.average);
    for (const item of items) item.highlight = all;
  }
  const highlight: Highlight = items.length === 1 ? items[0].highlight : commonHighlight(items.map((item) => item.highlight));
  return {
    value: items.length === 1 ? items[0].value : { kind: 'list', items },
    breakdown: render(text, scope.snippets).trim(),
    highlight,
    notes: run.notes,
    average: run.average,
  };
}
