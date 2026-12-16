/**
 * Rolls a group, `{a, b}` or `{4d6}`: the arguments are rolled first, and then
 * the modifiers keep, drop or count the pieces they gave. To the outside, the
 * group is a single piece worth its total.
 */
import { t } from '../../i18n.ts';
import type { Arg, Node, Step, Target } from '../ast.ts';
import { DiceError } from '../errors.ts';
import type { RolledDie, RolledItem } from '../functions/types.ts';
import type { Highlight } from '../types.ts';
import { addHiddenSnippet } from './breakdown.ts';
import { joinHighlights } from './highlight.ts';
import { discard, ranked } from './steps.ts';
import type { Cond, Die, Evaluated, Pool, Scope, Unit } from './types.ts';
import { numberValue, numeric, rollTargets, rolledTarget, scoreOf, some, uniqueDice } from './values.ts';

type GroupNode = Extract<Node, { type: 'group' }>;
type KeepOrDrop = Extract<Step, { type: 'keep' | 'drop' }>;
type Count = Extract<Step, { type: 'count' }>;

/** What the modifiers of the group do, with the targets of the count already rolled. */
interface GroupRules {
  keeps: KeepOrDrop[];
  drops: KeepOrDrop[];
  counted: boolean;
  hits: Cond[];
  misses: Cond[];
  score: (value: number) => number;
}

/** What a group is made of once its pieces are known. */
interface Grouped {
  total: number;
  dice: Die[];
  elements?: RolledItem[];
  highlight?: Highlight;
  parts: Pool['parts'];
}

/** The targets of the count are rolled after the dice. */
function groupRules(node: GroupNode, counted: Count | undefined, scope: Scope): GroupRules {
  const keeps = node.steps.filter((s): s is KeepOrDrop => s.type === 'keep');
  const drops = node.steps.filter((s): s is KeepOrDrop => s.type === 'drop');
  const rolled = counted ? rollTargets([...counted.hits, ...counted.misses], scope) : new Map<Target, Cond>();
  const hits = counted ? counted.hits.map((target) => rolledTarget(rolled, target)) : [];
  const misses = counted ? counted.misses.map((target) => rolledTarget(rolled, target)) : [];
  return { keeps, drops, counted: counted !== undefined, hits, misses, score: scoreOf(hits, misses, counted?.exclusive ?? false) };
}

/** The only kept die of a unit, the one that takes the mark of a count; null when there are none or several. */
function soleDie(unit: Unit): Die | null {
  const kept = unit.dice.filter((die) => die.kept);
  return kept.length === 1 ? kept[0] : null;
}

/** Keeps and discards among the units still kept, by value; a tie goes to the first. Then the dice that no kept unit uses are discarded. */
function keepAndDrop(units: Unit[], rules: GroupRules): void {
  const before = units.filter((unit) => unit.kept);
  let alive = before;
  for (const m of rules.keeps) {
    const keep = new Set(ranked(alive, m.which === 'high' ? 'desc' : 'asc').slice(0, m.count));
    alive = alive.filter((unit) => keep.has(unit));
  }
  for (const m of rules.drops) {
    const out = new Set(ranked(alive, m.which === 'low' ? 'asc' : 'desc').slice(0, m.count));
    alive = alive.filter((unit) => !out.has(unit));
  }
  const used = new Set<RolledDie>(uniqueDice(alive.map((unit) => unit.dice)));
  for (const unit of before) {
    if (alive.includes(unit)) continue;
    unit.kept = false;
    discard(unit.dice.filter((die) => !used.has(die)));
  }
}

function hitsOf(values: readonly number[], rules: GroupRules): number {
  return values.reduce((sum, value) => sum + rules.score(value), 0);
}

/** Counts the units still kept, each by `valueOf`. The marks of a count inside the group give way to these. */
function countUnits(units: Unit[], valueOf: (unit: Unit) => number, rules: GroupRules): number {
  for (const die of uniqueDice(units.map((unit) => unit.dice))) die.marks = die.marks.replace(/[*-]/g, '');
  const kept = units.filter((unit) => unit.kept);
  for (const unit of kept) {
    const value = valueOf(unit);
    const die = soleDie(unit);
    if (some(rules.hits, value) && die) die.marks += '*';
    if (some(rules.misses, value) && die) die.marks += '-';
  }
  return hitsOf(kept.map(valueOf), rules);
}

/** One expression with its own pool: the pieces of the pool are what the modifiers act on. */
function groupOfPool(only: Evaluated, pool: Pool, rules: GroupRules): Grouped {
  const item = only.items[0];
  const units = pool.terms.reduce<Unit[]>((all, term) => all.concat(term), []);
  let total: number;
  if (pool.terms.length === 0) {
    // No dice of its own: only a count looks at it, and keeping or discarding does nothing.
    total = rules.counted ? hitsOf([pool.total()], rules) : pool.total();
  } else {
    if (rules.counted && pool.terms.length > 1) throw new DiceError(t('error.groupShape'));
    keepAndDrop(units, rules);
    total = rules.counted ? countUnits(units, (unit) => pool.total(unit), rules) : pool.total();
  }
  const grouped: Grouped = { total, dice: uniqueDice([item.dice]), parts: rules.counted ? 'value' : pool.parts };
  if (item.highlight !== undefined) grouped.highlight = item.highlight;
  return grouped;
}

/** Several expressions, or one that gave a list: each result is an element worth its own value. */
function groupOfElements(args: { arg: Arg; ev: Evaluated }[], rules: GroupRules): Grouped {
  const sources: { item: RolledItem; label: string | undefined }[] = [];
  for (const { arg, ev } of args) for (const item of ev.items) sources.push({ item, label: arg.label ?? item.label });
  const units: Unit[] = sources.map(({ item }) => ({ value: numeric(item), kept: true, dice: item.dice as Die[] }));
  keepAndDrop(units, rules);
  const total = rules.counted ? countUnits(units, (unit) => unit.value, rules) : units.filter((unit) => unit.kept).reduce((sum, unit) => sum + unit.value, 0);
  const grouped: Grouped = { total, dice: uniqueDice(sources.map(({ item }) => item.dice)), parts: 'value' };
  const keptItems = sources.filter((_, i) => units[i].kept);
  if (!rules.counted) {
    grouped.elements = keptItems.map(({ item, label }) => {
      const element: RolledItem = { value: item.value, dice: item.dice };
      if (label !== undefined) element.label = label;
      if (item.highlight !== undefined) element.highlight = item.highlight;
      return element;
    });
  }
  // A function may have set the highlight of a result; then only the marks of functions count, and not the dice.
  // An element without a mark of a function counts as having none, like the operands of a calculation.
  if (keptItems.some(({ item }) => item.highlight !== undefined)) {
    grouped.highlight = keptItems.reduce<Highlight>((all, { item }) => joinHighlights(all, item.highlight !== undefined ? item.highlight : null), null);
  }
  return grouped;
}

export function rollGroup(node: GroupNode, scope: Scope): Evaluated {
  const { run } = scope;
  const counted = node.steps.find((s): s is Count => s.type === 'count');
  if (run.average && counted && !scope.rules.averageCounts) throw new DiceError(t('error.noAverage'));

  // The modifiers leave the breakdown, like those of a die.
  if (node.modifiersAt !== null) addHiddenSnippet(scope, node.modifiersAt, node.end);

  const args = node.args.map((arg) => ({ arg, ev: run.evaluate(arg.expr, scope, true) }));
  const only = args.length === 1 ? args[0].ev : null;
  const pool = only && only.items.length === 1 ? only.pool : null;
  const rules = groupRules(node, counted, scope);

  const { total, dice, elements, highlight, parts } = only && pool ? groupOfPool(only, pool, rules) : groupOfElements(args, rules);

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
