/**
 * The only door into the dice engines. The plugin checks and rolls formulas
 * here and reads the result types from here; nothing outside `src/dice/`
 * imports an engine directly (`tests/boundary.test.ts` enforces it).
 */
import { tryParse } from './legacy/notation.ts';
import { tryRoll } from './legacy/roll.ts';
import type { Outcome, RollRequest } from './types.ts';

export type { Highlight, ItemValue, Outcome, ResultItem, ResultValue, RollRequest } from './types.ts';

/**
 * Validates `formula` without rolling it. The error comes already translated.
 * `end` is where the formula ends and free text begins; the legacy engine has
 * no free text, so it is the length of the formula.
 */
export function check(formula: string, request: RollRequest = {}): { ok: true; end: number } | { error: string } {
  const parsed = tryParse(formula, { defaultFaces: request.defaultFaces });
  if ('error' in parsed) return parsed;
  return { ok: true, end: formula.length };
}

/** Rolls `formula`. The error comes already translated. */
export function roll(formula: string, request: RollRequest = {}): { outcome: Outcome } | { error: string } {
  const rolled = tryRoll(formula, request);
  if ('error' in rolled) return rolled;
  const legacy = rolled.outcome;
  return {
    outcome: {
      value: { kind: 'number', value: legacy.total },
      breakdown: legacy.breakdown,
      highlight: legacy.allMax ? 'max' : legacy.allMin ? 'min' : null,
      notes: legacy.notes,
      average: legacy.average,
    },
  };
}
