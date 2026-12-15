/**
 * What the dice engines hand to the plugin: the shape of a result and of a
 * roll request. The plugin reads these through `index.ts`, never an engine.
 */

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

export interface RollRequest {
  /** Every die shows its average instead of being rolled (`|avg`). */
  average?: boolean;
  /** A name in the formula: a number (a note field) or a formula (a saved one), or undefined when unknown. */
  resolve?: (name: string) => number | string | undefined;
  /** Returns a number in [0, 1), like `Math.random`; for tests. */
  random?: () => number;
  /** The faces of a die written without them (the setting; goes away with the legacy-only options). */
  defaultFaces?: number;
}
