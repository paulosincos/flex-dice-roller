/**
 * The tree the parser builds. Positions are 0-based offsets into the formula
 * as written; `end` is exclusive and never includes spaces. A node does not
 * include the `[label]`s around it: the labels stay in the text, and only
 * an `Arg` remembers the label that names its results.
 */

export interface Span {
  start: number;
  end: number;
}

/** `>` and `<` include the target, like `>=` and `<=` (the Roll20 rule). */
export type Comparison = '=' | '>' | '<' | '>=' | '<=';

/** A condition such as `>4` or `=(1d6)`. Without a written operator, `op` is `=`. */
export type Target = Span & {
  op: Comparison;
  /** A number, or the expression inside the parentheses. */
  value: Node;
};

/** The modifiers of a die or group, in the order they were written. */
export type Modifier = Span &
  (
    /** `!`, `!!` and `!p`, with an optional target. */
    | { type: 'explode'; mode: '!' | '!!' | '!p'; target: Target | null }
    /** `r`, or `ro` (`once`). */
    | { type: 'reroll'; once: boolean; target: Target | null }
    /** `cs` (success) and `cf` (failure): a critical shown, not counted. */
    | { type: 'critical'; kind: 'success' | 'failure'; target: Target }
    | { type: 'sort'; order: 'asc' | 'desc' }
    /** `m` marks repeated values; `mt` (`distinct`) counts the values that repeat. `count` is null when not written. */
    | { type: 'match'; distinct: boolean; count: number | null; target: Target | null }
    /** `k`, `kh` (high) and `kl` (low). `count` is null when not written. */
    | { type: 'keep'; which: 'high' | 'low'; count: number | null }
    /** `d`, `dl` (low) and `dh` (high). `count` is null when not written. */
    | { type: 'drop'; which: 'high' | 'low'; count: number | null }
    /** A success target: `>4`, `=6`. */
    | { type: 'success'; target: Target }
    /** `f1`: each failure takes away a success. */
    | { type: 'failure'; target: Target }
  );

export type Faces =
  | { kind: 'number'; value: number }
  | { kind: 'percent' }
  | { kind: 'fate' }
  /** `d(2+4)`: the expression inside the parentheses. */
  | { kind: 'expr'; expr: Node };

/** An argument of a group or a function. `label` is the `[name]` that ends it. */
export type Arg = Span & {
  expr: Node;
  label?: string;
};

export type BinaryOp = '+' | '-' | '*' | '/' | '%' | '**';

export type Node = Span &
  (
    | { type: 'number'; value: number }
    | { type: 'paren'; expr: Node }
    /** A sign before an expression; `+` leaves the value as it is. */
    | { type: 'negate'; sign: '+' | '-'; expr: Node }
    | { type: 'binary'; op: BinaryOp; left: Node; right: Node }
    /** A saved formula or a note field. */
    | { type: 'name'; name: string }
    /** `count` is null for a single die; a calculated count, as in `(1d4)d6`, is its expression. */
    | { type: 'dice'; count: Node | null; faces: Faces; modifiers: Modifier[] }
    | { type: 'group'; args: Arg[]; modifiers: Modifier[] }
    | { type: 'call'; name: string; args: Arg[] }
  );
