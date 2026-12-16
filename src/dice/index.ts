/**
 * The only door into the dice engines. The plugin checks and rolls formulas
 * here and reads the result types from here; nothing outside `src/dice/`
 * imports an engine directly (`tests/boundary.test.ts` enforces it).
 *
 * The plugin decides which engine reads a formula (`RollRequest.engine`).
 * This file reads the formula with the parser of that engine, and the
 * evaluator rolls the tree; a saved formula is read with the parser of its own
 * engine, so one engine can use the saved formulas of the other.
 */
import { t } from '../i18n.ts';
import type { Formula, Node } from './ast.ts';
import { DiceError } from './errors.ts';
import { evaluateFormula, functionsOf } from './evaluator/index.ts';
import type { ReadFormula } from './evaluator/index.ts';
import type { RollFunction } from './functions/types.ts';
import { modifiersOf } from './modifiers/registry.ts';
import type { ModifierRegistry } from './modifiers/types.ts';
import { parseFormula } from './legacy/notation.ts';
import { parse } from './parser.ts';
import type { Engine, Outcome, RollRequest } from './types.ts';

export { reviewFormula } from './review.ts';
export type { Review } from './review.ts';
export { createModifiers } from './modifiers/registry.ts';
export type { DiceModifier, ModifierArg, ModifierDice, ModifierRegistry, Piece } from './modifiers/types.ts';
export type { Engine, Highlight, ItemValue, Outcome, ResultItem, ResultValue, Resolved, RollRequest } from './types.ts';

/** Reads `formula` with the parser of `engine`. Throws a `DiceError`. */
export function readFormula(formula: string, engine: Engine, functions: ReadonlyMap<string, RollFunction>, modifiers: ModifierRegistry): Formula {
  return engine === 'legacy' ? parseFormula(formula) : parse(formula, functions, modifiers);
}

/** Does the tree have a dice term anywhere? */
function hasDice(node: Node): boolean {
  switch (node.type) {
    case 'dice':
      return true;
    case 'binary':
      return hasDice(node.left) || hasDice(node.right);
    case 'negate':
    case 'paren':
      return hasDice(node.expr);
    default:
      return false;
  }
}

/** The hint for a formula the Roll20 engine cannot read: the legacy engine can, and it has dice. */
function legacyHint(formula: string): string {
  try {
    return hasDice(parseFormula(formula).node) ? ` ${t('error.tryLegacy')}` : '';
  } catch (e) {
    if (e instanceof DiceError) return '';
    throw e;
  }
}

/**
 * Validates `formula` without rolling it. The error comes already translated.
 * `end` is where the formula ends and free text begins; the legacy engine has
 * no free text, so it is the length of the formula.
 */
export function check(formula: string, request: RollRequest): { ok: true; end: number } | { error: string } {
  try {
    return { ok: true, end: readFormula(formula, request.engine, functionsOf(request), modifiersOf(request)).end };
  } catch (e) {
    if (e instanceof DiceError) return { error: request.engine === 'legacy' ? e.message : e.message + legacyHint(formula) };
    throw e;
  }
}

/**
 * Rolls `formula` and throws a `DiceError` when it cannot. Without the hint
 * of `roll`: it is the plain failure of the engine.
 */
export function rollFormula(formula: string, request: RollRequest): Outcome {
  const functions = functionsOf(request);
  const modifiers = modifiersOf(request);
  const read: ReadFormula = (text, engine) => readFormula(text, engine, functions, modifiers);
  return evaluateFormula(read(formula, request.engine), formula, request, read);
}

/** Rolls `formula`. The error comes already translated. */
export function roll(formula: string, request: RollRequest): { outcome: Outcome } | { error: string } {
  try {
    if (request.engine !== 'legacy') {
      try {
        parse(formula, functionsOf(request), modifiersOf(request));
      } catch (e) {
        // Only the formula of the roll gets the hint, never a saved formula used by name.
        if (e instanceof DiceError) throw new DiceError(e.message + legacyHint(formula));
        throw e;
      }
    }
    return { outcome: rollFormula(formula, request) };
  } catch (e) {
    if (e instanceof DiceError) return { error: e.message };
    throw e;
  }
}
