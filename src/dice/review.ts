/**
 * Which formulas written for the legacy engine read differently, or not at
 * all, in the new one (D9). Pure: it only reads the two parsers' trees.
 */
import { DiceError } from './errors.ts';
import { functionsOf } from './evaluate.ts';
import { tryParse } from './legacy/notation.ts';
import type { Condition, Node } from './legacy/notation.ts';
import { parse } from './parser.ts';

/** `null`: the formula reads the same (or never worked). */
export type Review = { reason: 'invalid'; error: string } | { reason: 'changed' } | null;

/** A calculated count with `/` or a minus (a sign included): the new engine rounds it, or rolls no dice. */
function countChanges(node: Node): boolean {
  switch (node.type) {
    case 'negate':
      return true;
    case 'binary':
      return node.op === '/' || node.op === '-' || countChanges(node.left) || countChanges(node.right);
    case 'group':
      return countChanges(node.expr);
    default:
      return false;
  }
}

function conditionChanges(condition: Condition): boolean {
  if (condition.op === '>' || condition.op === '<') return true;
  // A rolled target, as in `>1d6`.
  return condition.value.type !== 'number' || changes(condition.value);
}

/** Does anything in the legacy tree mean something else in the new engine? */
function changes(node: Node): boolean {
  switch (node.type) {
    case 'binary':
      return changes(node.left) || changes(node.right);
    case 'negate':
    case 'group':
      return changes(node.expr);
    case 'dice': {
      // The new engine reads `1d66%` as a remainder, and `dS` as a name.
      if (node.die.kind === 'percent' || node.die.kind === 'stunt') return true;
      if (node.count && (countChanges(node.count) || changes(node.count))) return true;
      if (node.conditions.some(conditionChanges)) return true;
      let keeps = false;
      let drops = false;
      for (const modifier of node.modifiers) {
        if (modifier.type === 'explode' || modifier.type === 'reroll') return true;
        if (modifier.type === 'keep') keeps = true;
        if (modifier.type === 'drop') drops = true;
      }
      return keeps && drops;
    }
    default:
      return false;
  }
}

/**
 * Reviews one formula (no flags, no `dice:` prefix) that the legacy engine
 * read. `invalid` when the new engine does not read it, `changed` when it
 * reads it but may roll something else.
 */
export function reviewFormula(formula: string): Review {
  const legacy = tryParse(formula);
  if ('error' in legacy) return null;
  let end: number;
  try {
    end = parse(formula, functionsOf({})).end;
  } catch (e) {
    if (e instanceof DiceError) return { reason: 'invalid', error: e.message };
    throw e;
  }
  // Free text after the formula (`2d6 r`) is dropped by the new engine, but the legacy one read it.
  if (formula.includes('{') || end < formula.replace(/\s+$/, '').length || changes(legacy.node)) return { reason: 'changed' };
  return null;
}
