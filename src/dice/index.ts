/**
 * The only door into the dice engines. The plugin checks and rolls formulas
 * here and reads the result types from here; nothing outside `src/dice/`
 * imports an engine directly (`tests/boundary.test.ts` enforces it).
 *
 * The plugin decides which engine reads a formula (`RollRequest.engine`).
 * This file only runs it, and links the two when a saved formula of one
 * engine is used by name inside a formula of the other (D14).
 */
import { t } from '../i18n.ts';
import { DiceError } from './errors.ts';
import { MAX_DICE, MAX_NAME_DEPTH, functionsOf, rollFormula as rollNew } from './evaluate.ts';
import { DiceSyntaxError, parseFormula, tryParse } from './legacy/notation.ts';
import type { Node as LegacyNode } from './legacy/notation.ts';
import { RollError, rollFormula as rollLegacy, rollNode } from './legacy/roll.ts';
import type { RollOptions } from './legacy/roll.ts';
import { parse } from './parser.ts';
import type { LegacyBridge, LegacyValue, Link, Outcome, RollRequest } from './types.ts';

export type { Engine, Highlight, ItemValue, Outcome, ResultItem, ResultValue, Resolved, RollRequest } from './types.ts';

/** Does the legacy tree have a dice term anywhere? */
function hasDice(node: LegacyNode): boolean {
  switch (node.type) {
    case 'dice':
      return true;
    case 'binary':
      return hasDice(node.left) || hasDice(node.right);
    case 'negate':
    case 'group':
      return hasDice(node.expr);
    default:
      return false;
  }
}

/** The hint for a formula the new engine cannot read: the legacy engine can, and it has dice. */
function legacyHint(formula: string, request: RollRequest): string {
  const parsed = tryParse(formula, { defaultFaces: request.defaultFaces });
  return 'node' in parsed && hasDice(parsed.node) ? ` ${t('error.tryLegacy')}` : '';
}

/**
 * Validates `formula` without rolling it. The error comes already translated.
 * `end` is where the formula ends and free text begins; the legacy engine has
 * no free text, so it is the length of the formula.
 */
export function check(formula: string, request: RollRequest): { ok: true; end: number } | { error: string } {
  if (request.engine === 'legacy') {
    const parsed = tryParse(formula, { defaultFaces: request.defaultFaces });
    if ('error' in parsed) return parsed;
    return { ok: true, end: formula.length };
  }
  try {
    return { ok: true, end: parse(formula, functionsOf(request)).end };
  } catch (e) {
    if (e instanceof DiceError) return { error: e.message + legacyHint(formula, request) };
    throw e;
  }
}

/** Rolls `formula`. The error comes already translated. */
export function roll(formula: string, request: RollRequest): { outcome: Outcome } | { error: string } {
  const shared = { rolled: 0 };
  const link: Link = { shared, depth: 0 };
  link.bridge = bridgeOf(request, shared);
  try {
    return { outcome: request.engine === 'legacy' ? rollLegacyOutcome(formula, request, link) : rollNewOutcome(formula, request, link) };
  } catch (e) {
    if (e instanceof DiceError || e instanceof DiceSyntaxError || e instanceof RollError) return { error: e.message };
    throw e;
  }
}

function rollNewOutcome(formula: string, request: RollRequest, link: Link): Outcome {
  try {
    parse(formula, functionsOf(request));
  } catch (e) {
    // Only the formula of the roll gets the hint, never a saved formula used by name.
    if (e instanceof DiceError) throw new DiceError(e.message + legacyHint(formula, request));
    throw e;
  }
  return rollNew(formula, request, link);
}

function rollLegacyOutcome(formula: string, request: RollRequest, link: Link): Outcome {
  const legacy = rollLegacy(formula, legacyOptions(request, link));
  return {
    value: { kind: 'number', value: legacy.total },
    breakdown: legacy.breakdown,
    highlight: legacy.allMax ? 'max' : legacy.allMin ? 'min' : null,
    notes: legacy.notes,
    average: legacy.average,
  };
}

// The link between the engines. The depth counts every saved formula of the
// new engine and every passage from one engine to the other; the legacy engine
// keeps its own count for its own names. The dice of both go into `shared`.

/** How the new evaluator rolls a saved formula of the legacy engine. */
function bridgeOf(request: RollRequest, shared: Link['shared']): LegacyBridge {
  const bridge: LegacyBridge = {
    roll(name: string, formula: string, depth: number): LegacyValue {
      let node: LegacyNode;
      try {
        node = parseFormula(formula, { defaultFaces: request.defaultFaces });
      } catch (e) {
        if (e instanceof DiceSyntaxError) throw new DiceError(t('error.savedFormula', { name, message: e.message }));
        throw e;
      }
      try {
        const outcome = rollNode(node, formula, legacyOptions(request, { shared, bridge, depth }));
        return {
          value: outcome.total,
          text: outcome.breakdown,
          compound: node.type === 'binary' || node.type === 'negate',
          highlight: outcome.allMax ? 'max' : outcome.allMin ? 'min' : null,
          notes: outcome.notes,
        };
      } catch (e) {
        if (e instanceof RollError) throw new DiceError(e.message);
        throw e;
      }
    },
  };
  return bridge;
}

/** What the legacy engine gets: every die it draws is counted, and a name of the new engine is rolled here. */
function legacyOptions(request: RollRequest, link: Link): RollOptions {
  const random = request.random ?? Math.random;
  return {
    defaultFaces: request.defaultFaces,
    average: request.average,
    random: () => {
      if (++link.shared.rolled > MAX_DICE) throw new RollError(t('error.tooManyDice', { max: MAX_DICE }));
      return random();
    },
    resolve: (name) => {
      const found = request.resolve?.(name);
      if (found === undefined || typeof found === 'number') return found;
      if ('error' in found) throw new RollError(t('error.savedFormula', { name, message: found.error }));
      // The legacy engine rolls its own formulas; it takes the text.
      if (found.engine === 'legacy') return found.formula;
      return rollNewName(name, found.formula, request, link);
    },
  };
}

/** A saved formula of the new engine used inside a legacy formula: it comes back as a number. */
function rollNewName(name: string, formula: string, request: RollRequest, link: Link): number {
  if (link.depth >= MAX_NAME_DEPTH) throw new RollError(t('error.selfRef', { name }));
  // Each saved formula used counts as one die, as in the new engine.
  if (++link.shared.rolled > MAX_DICE) throw new RollError(t('error.tooManyDice', { max: MAX_DICE }));
  try {
    try {
      parse(formula, functionsOf(request));
    } catch (e) {
      if (e instanceof DiceError) throw new DiceError(t('error.savedFormula', { name, message: e.message }));
      throw e;
    }
    // The notes of the new engine are lost: the legacy one has nowhere to keep them.
    const { value } = rollNew(formula, request, { shared: link.shared, bridge: link.bridge, depth: link.depth + 1 });
    if (value.kind !== 'number') throw new DiceError(t('error.notNumber'));
    return value.value;
  } catch (e) {
    if (e instanceof DiceError) throw new RollError(e.message);
    throw e;
  }
}
