/**
 * What the dice engines hand to the plugin: the shape of a result and of a
 * roll request. The plugin reads these through `index.ts`, never an engine.
 */

import type { RollFunction } from './functions/types.ts';

/** Visual emphasis: is-max, is-min or both at once (is-mixed, only from the new engine on). */
export type Highlight = 'max' | 'min' | 'mixed' | null;

/** The value of a single result. */
export type ItemValue =
  /** A numeric total: "2d6+3" → 10. */
  | { kind: 'number'; value: number }
  /** Ready-made text, from templates or oracles: "Yes, but...". */
  | { kind: 'text'; text: string }
  /** A count of symbols, from narrative dice: 2 Successes, 1 Threat (labels already translated). */
  | { kind: 'tally'; items: { label: string; count: number }[] };

export type ResultValue =
  | ItemValue
  /** Several independent results: six attributes, a few attacks. Always two or more. */
  | { kind: 'list'; items: ResultItem[] };

export interface ResultItem {
  label?: string;
  /** No nested lists. */
  value: ItemValue;
  highlight: Highlight;
}

export interface Outcome {
  value: ResultValue;
  /** The formula with its rolls, such as "[3, 5d] + 2"; empty when there is nothing to show. */
  breakdown: string;
  highlight: Highlight;
  /** Extra lines, such as stunt points. */
  notes: string[];
  average: boolean;
}

/** Which engine reads a formula: the Roll20 notation, or the frozen Dice Roller one. */
export type Engine = 'roll20' | 'legacy';

/** What `resolve` knows about a name. */
export type Resolved =
  /** A note field. */
  | number
  /** A saved formula, with the engine that rolls it already decided. */
  | { formula: string; engine: Engine }
  /** A saved formula that cannot be used (invalid flags); the text is the reason. */
  | { error: string };

export interface RollRequest {
  /** Which engine reads the formula; the plugin decides it (the flag, or the "Legacy mode" setting). */
  engine: Engine;
  /** Every die shows its average instead of being rolled (`|avg`). */
  average?: boolean;
  /** A name in the formula, or undefined when unknown. */
  resolve?: (name: string) => Resolved | undefined;
  /** Returns a number in [0, 1), like `Math.random`; for tests. */
  random?: () => number;
  /** The faces of a die written without them (the setting; goes away with the legacy-only options). */
  defaultFaces?: number;
  /** The functions the new engine knows; the built-in ones when absent. */
  functions?: ReadonlyMap<string, RollFunction>;
}

// What links the two engines. The facade builds it for each roll; it does not leave `src/dice/`.

/** Shared by every roll of one formula, whichever engine runs it. */
export interface Shared {
  /** Dice drawn so far, by both engines. */
  rolled: number;
}

/** What a saved formula of the legacy engine gives back to the new one. */
export interface LegacyValue {
  value: number;
  /** Its breakdown. */
  text: string;
  /** It is a calculation: it goes in parentheses unless it stands alone. */
  compound: boolean;
  highlight: 'max' | 'min' | null;
  notes: string[];
}

/** What the new evaluator receives from the facade. `evaluate.ts` imports nothing from `legacy/`. */
export interface LegacyBridge {
  /** Rolls a saved formula of the legacy engine. `depth` already counts this name. Throws `DiceError`. */
  roll(name: string, formula: string, depth: number): LegacyValue;
}

/** How a roll of the new engine is tied to the roll around it. */
export interface Link {
  shared: Shared;
  bridge?: LegacyBridge;
  /** Saved formulas, and passages between engines, already open. */
  depth: number;
}
